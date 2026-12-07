import re
from datetime import date, time, timezone

from flask import Blueprint, request
from psycopg.errors import ExclusionViolation

from db import get_db


api = Blueprint("api", __name__, url_prefix="/api")
TIME_FORMAT = re.compile(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]")
MAX_ID = 2**63 - 1
BOOKINGS_SELECT = """
    SELECT b.*, u.name AS user_name
    FROM bookings AS b
    JOIN "user" AS u ON u.id = b.user_id
"""


class ApiError(Exception):
    def __init__(self, status, code, message):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


def reservation_date(value):
    if isinstance(value, str):
        try:
            day = date.fromisoformat(value)
            if day.isoformat() == value:
                return day
        except ValueError:
            pass
    raise ApiError(400, "invalid_date", "Укажите дату в формате YYYY-MM-DD.")


def reservation_interval(date_value, start_time, end_time):
    day = reservation_date(date_value)
    for value in (start_time, end_time):
        if not isinstance(value, str) or not TIME_FORMAT.fullmatch(value):
            raise ApiError(400, "invalid_time", "Укажите время в формате HH:MM.")

    if start_time >= end_time:
        raise ApiError(400, "invalid_interval", "Начало должно быть раньше окончания.")
    if start_time < "09:00" or end_time > "18:00":
        raise ApiError(400, "outside_opening_hours", "Помещения доступны с 09:00 до 18:00.")
    return day, time.fromisoformat(start_time), time.fromisoformat(end_time)


def room_identifier(value):
    if type(value) is int and 1 <= value <= MAX_ID:
        return value
    raise ApiError(400, "invalid_room_id", "Укажите целочисленный room_id больше нуля.")


def booking_response(booking):
    booking["date_reservation"] = booking["date_reservation"].isoformat()
    for field in ("start_time", "end_time"):
        booking[field] = booking[field].isoformat(timespec="minutes")
    for field in ("created_at", "cancelled_at"):
        value = booking[field]
        if value is not None:
            utc_value = value.astimezone(timezone.utc)
            booking[field] = utc_value.isoformat(timespec="milliseconds").replace("+00:00", "Z")
    return booking


@api.get("/rooms")
def list_rooms():
    day = request.args.get("date_reservation")
    start_time = request.args.get("start_time")
    end_time = request.args.get("end_time")
    query = "SELECT r.* FROM rooms AS r WHERE r.is_active"
    params = ()

    if any(value is not None for value in (day, start_time, end_time)):
        day, start_time, end_time = reservation_interval(day, start_time, end_time)
        query += """
            AND NOT EXISTS (
                SELECT 1 FROM bookings AS b
                WHERE b.room_id = r.id AND b.status = 'active'
                    AND b.date_reservation = %s AND b.start_time < %s AND b.end_time > %s
            )
        """
        params = (day, end_time, start_time)

    return get_db().execute(query + " ORDER BY r.id", params).fetchall()


@api.get("/bookings")
def list_bookings():
    day = request.args.get("date_reservation")
    room_id = request.args.get("room_id")
    conditions = []
    params = []

    if day is not None:
        conditions.append("b.date_reservation = %s")
        params.append(reservation_date(day))
    if room_id is not None:
        number = int(room_id) if re.fullmatch(r"[0-9]{1,19}", room_id) else None
        conditions.append("b.room_id = %s")
        params.append(room_identifier(number))

    query = BOOKINGS_SELECT
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    query += " ORDER BY b.date_reservation, b.start_time, b.id"
    return [booking_response(row) for row in get_db().execute(query, params)]


@api.post("/bookings")
def create_booking():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise ApiError(400, "invalid_body", "Ожидается объект JSON.")

    name = payload.get("user_name")
    user_name = name.strip() if isinstance(name, str) else ""
    if not 1 <= len(user_name) <= 100 or not user_name.isprintable():
        raise ApiError(400, "invalid_user_name", "Укажите имя длиной от 1 до 100 символов.")
    room_id = room_identifier(payload.get("room_id"))
    day, start_time, end_time = reservation_interval(
        payload.get("date_reservation"), payload.get("start_time"), payload.get("end_time")
    )

    database = get_db()
    try:
        with database.transaction():
            # Serialize concurrent inserts for each room before checking availability.
            room = database.execute(
                "SELECT is_active FROM rooms WHERE id = %s FOR NO KEY UPDATE", (room_id,)
            ).fetchone()
            if room is None:
                raise ApiError(404, "room_not_found", "Помещение не найдено.")
            if not room["is_active"]:
                raise ApiError(409, "room_inactive", "Помещение недоступно для бронирования.")

            database.execute(
                'INSERT INTO "user" (name) VALUES (%s) ON CONFLICT (name) DO NOTHING', (user_name,)
            )
            user = database.execute('SELECT id FROM "user" WHERE name = %s', (user_name,)).fetchone()
            booking = database.execute(
                """
                INSERT INTO bookings (user_id, room_id, date_reservation, start_time, end_time)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING *
                """,
                (user["id"], room_id, day, start_time, end_time),
            ).fetchone()
            booking["user_name"] = user_name
    except ExclusionViolation as error:
        if error.diag.constraint_name != "bookings_no_overlap":
            raise
        raise ApiError(409, "booking_conflict", "Помещение уже занято в это время.") from error
    return booking_response(booking), 201


@api.patch("/bookings/<int:booking_id>/cancel")
def cancel_booking(booking_id):
    if not 1 <= booking_id <= MAX_ID:
        raise ApiError(404, "booking_not_found", "Бронирование не найдено.")

    database = get_db()
    with database.transaction():
        database.execute(
            """
            UPDATE bookings
            SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP
            WHERE id = %s AND status = 'active'
            """,
            (booking_id,),
        )
        booking = database.execute(BOOKINGS_SELECT + " WHERE b.id = %s", (booking_id,)).fetchone()
        if booking is None:
            raise ApiError(404, "booking_not_found", "Бронирование не найдено.")
    return booking_response(booking)
