import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import psycopg
from psycopg import sql
from psycopg.conninfo import make_conninfo
from psycopg.errors import ExclusionViolation

from app import create_app


TEST_DATABASE_URL = os.environ.get("CAMPUS_TEST_DATABASE_URL")


@unittest.skipUnless(TEST_DATABASE_URL, "Укажите CAMPUS_TEST_DATABASE_URL для тестов PostgreSQL.")
class BookingApiTests(unittest.TestCase):
    def setUp(self):
        database = psycopg.connect(TEST_DATABASE_URL, autocommit=True, connect_timeout=5)
        self.addCleanup(database.close)
        schema = f"campus_test_{uuid4().hex}"
        identifier = sql.Identifier(schema)
        database.execute(sql.SQL("CREATE SCHEMA {}").format(identifier))
        self.addCleanup(database.execute, sql.SQL("DROP SCHEMA {} CASCADE").format(identifier))
        self.config = {
            "TESTING": True,
            "DATABASE_URL": make_conninfo(TEST_DATABASE_URL, options=f"-c search_path={schema},public"),
            "CORS_ORIGINS": "http://localhost:5173",
        }
        self.app = create_app(self.config)
        self.client = self.app.test_client()
        self.payload = {
            "user_name": "  Студент  ",
            "room_id": 1,
            "date_reservation": "2026-12-08",
            "start_time": "13:00",
            "end_time": "14:00",
        }

    def test_catalog_and_initial_bookings(self):
        response = self.client.get("/api/rooms")
        self.assertEqual(response.status_code, 200)
        rooms = response.json
        self.assertEqual(len(rooms), 5)
        self.assertEqual(rooms[0]["equipment"], ["Wi-Fi", "экран"])
        self.assertEqual(rooms[0]["capacity"], 8)
        self.assertIs(rooms[0]["is_active"], True)
        self.assertTrue(all(isinstance(room["floor"], int) for room in rooms))

        bookings = self.client.get("/api/bookings?date_reservation=2026-12-08").json
        self.assertEqual(
            [(b["room_id"], b["start_time"], b["end_time"]) for b in bookings],
            [(1, "12:00", "13:00"), (3, "14:00", "15:00")],
        )

    def test_adjacent_booking_and_overlap(self):
        response = self.client.post("/api/bookings", json=self.payload)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json["user_name"], "Студент")
        self.assertEqual(response.json["status"], "active")
        self.assertEqual(response.json["date_reservation"], "2026-12-08")
        self.assertEqual(response.json["start_time"], "13:00")
        self.assertEqual(response.json["end_time"], "14:00")
        self.assertTrue(response.json["created_at"].endswith("Z"))

        overlapping = dict(self.payload, start_time="12:30", end_time="13:30")
        conflict = self.client.post("/api/bookings", json=overlapping)
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(conflict.json["error"]["code"], "booking_conflict")

        other_room = self.client.post("/api/bookings", json=dict(overlapping, room_id=2))
        self.assertEqual(other_room.status_code, 201)
        self.assertEqual(other_room.json["user_id"], response.json["user_id"])
        next_day = self.client.post("/api/bookings", json=dict(overlapping, date_reservation="2026-12-09"))
        self.assertEqual(next_day.status_code, 201)

    def test_cancel_rebook_and_persist(self):
        booking = self.client.post("/api/bookings", json=self.payload).json
        query = {key: self.payload[key] for key in ("date_reservation", "start_time", "end_time")}
        free_rooms = self.client.get("/api/rooms", query_string=query).json
        self.assertNotIn(1, [room["id"] for room in free_rooms])

        url = f"/api/bookings/{booking['id']}/cancel"
        cancellation = self.client.patch(url)
        self.assertEqual(cancellation.status_code, 200)
        self.assertEqual(cancellation.json["status"], "cancelled")
        self.assertTrue(cancellation.json["cancelled_at"])
        self.assertEqual(self.client.patch(url).json, cancellation.json)

        client = create_app(self.config).test_client()
        free_rooms = client.get("/api/rooms", query_string=query).json
        self.assertIn(1, [room["id"] for room in free_rooms])
        self.assertEqual(client.post("/api/bookings", json=self.payload).status_code, 201)
        bookings = client.get("/api/bookings?room_id=1&date_reservation=2026-12-08").json
        self.assertEqual([b["status"] for b in bookings], ["active", "cancelled", "active"])

    def test_invalid_input(self):
        cases = (
            ({"end_time": "12:00"}, "invalid_interval"),
            ({"end_time": "13:00"}, "invalid_interval"),
            ({"date_reservation": "2026-02-30"}, "invalid_date"),
            ({"end_time": "14:99"}, "invalid_time"),
            ({"start_time": "08:59"}, "outside_opening_hours"),
            ({"end_time": "18:01"}, "outside_opening_hours"),
            ({"room_id": True}, "invalid_room_id"),
            ({"user_name": "  "}, "invalid_user_name"),
        )
        for overrides, code in cases:
            with self.subTest(overrides=overrides):
                response = self.client.post("/api/bookings", json=dict(self.payload, **overrides))
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json["error"]["code"], code)
        self.assertEqual(self.client.get("/api/rooms?date_reservation=2026-12-08").status_code, 400)
        self.assertEqual(self.client.post("/api/bookings", json=dict(self.payload, room_id=999)).status_code, 404)
        self.assertEqual(self.client.patch("/api/bookings/999/cancel").status_code, 404)

    def test_concurrent_requests_for_same_slot(self):
        ready = Barrier(2, timeout=5)

        def reserve(name):
            client = self.app.test_client()
            ready.wait()
            return client.post("/api/bookings", json=dict(self.payload, user_name=name)).status_code

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(reserve, ("Студент 1", "Студент 2")))
        self.assertCountEqual(results, [201, 409])

    def test_database_rejects_overlapping_insert(self):
        with psycopg.connect(self.config["DATABASE_URL"], autocommit=True) as database:
            with self.assertRaises(ExclusionViolation) as raised:
                database.execute(
                    """
                    INSERT INTO bookings (user_id, room_id, date_reservation, start_time, end_time)
                    VALUES (1, 1, DATE '2026-12-08', TIME '12:30', TIME '13:30')
                    """
                )
        self.assertEqual(raised.exception.diag.constraint_name, "bookings_no_overlap")

    def test_frontend_preflight(self):
        response = self.client.options(
            "/api/bookings",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], "http://localhost:5173")
        self.assertIn("POST", response.headers["Access-Control-Allow-Methods"])
        self.assertIn("Content-Type", response.headers["Access-Control-Allow-Headers"])
