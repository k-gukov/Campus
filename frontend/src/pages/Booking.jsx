import React, { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowRight, CalendarCheck, ChevronLeft, ChevronRight, Clock3, Layers, MapPin, Users } from 'lucide-react';
import { PageTitle, RoomFeatures, RoomIcon, formatCapacity } from '../components.jsx';
import {
  ACTIVE, CLOSING_TIME, DEMO_DATE, OPENING_MINUTE, OPENING_TIME, WORKDAY_MINUTES,
  compareBookings, formatDate, parseDate, timeToMinutes, toDateKey, validateTime,
} from '../data.js';

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const scheduleTicks = ['09:00', '12:00', '15:00', '18:00'];

function FloorPlan({ rooms, room, onSelect }) {
  return (
    <section className="panel panel-padding">
      <div className="panel-heading">
        <div><h2>Схема помещений</h2><p>Нажмите на помещение, чтобы открыть его календарь.</p></div>
        <span className="floor-label"><Layers size={15} aria-hidden="true" /> 1 этаж</span>
      </div>
      <div className="floor-plan">
        {rooms.map((item) => (
          <button
            type="button"
            className="floor-room"
            style={{ gridArea: item.id }}
            key={item.id}
            aria-pressed={item.id === room.id}
            onClick={() => onSelect(item.id)}
          >
            <div className="floor-room-top"><RoomIcon room={item} /><span>{item.code}</span></div>
            <strong>{item.name}</strong>
            <span className="floor-capacity"><Users size={13} aria-hidden="true" /> {formatCapacity(item.capacity)}</span>
          </button>
        ))}
        <div className="corridor"><span>Коридор</span></div>
        <div className="entrance"><ArrowDownToLine size={17} aria-hidden="true" /> Вход</div>
      </div>
    </section>
  );
}

function Calendar({ date, onChange, roomBookings }) {
  const [month, setMonth] = useState(() => parseDate(date));
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const first = new Date(year, monthIndex, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, index) =>
    new Date(year, monthIndex, index - offset + 1));
  const daysWithBookings = new Set(roomBookings.map((item) => item.date));
  const monthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(month);

  function changeMonth(direction) {
    setMonth(new Date(year, monthIndex + direction, 1));
  }

  return (
    <div className="calendar">
      <div className="calendar-heading">
        <button type="button" className="icon-button" aria-label="Предыдущий месяц" onClick={() => changeMonth(-1)}><ChevronLeft size={18} /></button>
        <strong className="month-label" aria-live="polite">{monthLabel}</strong>
        <button type="button" className="icon-button" aria-label="Следующий месяц" onClick={() => changeMonth(1)}><ChevronRight size={18} /></button>
      </div>
      <div className="calendar-grid">
        {weekDays.map((day) => <span className="weekday" key={day}>{day}</span>)}
        {days.map((day) => {
          const key = toDateKey(day);
          const occupied = daysWithBookings.has(key);
          const outside = day.getMonth() !== monthIndex;
          return (
            <button
              type="button"
              key={key}
              className={`day${outside ? ' outside' : ''}${occupied ? ' has-bookings' : ''}`}
              aria-pressed={key === date}
              aria-label={`${formatDate(key)}${occupied ? ', есть бронирования' : ''}`}
              onClick={() => {
                if (outside) setMonth(day);
                onChange(key);
              }}
            >{day.getDate()}</button>
          );
        })}
      </div>
      <div className="calendar-legend"><span className="dot red" /> Есть бронирования</div>
    </div>
  );
}

function DailySchedule({ room, date, bookings }) {
  return (
    <section className="panel panel-padding">
      <div className="panel-heading">
        <div><h2>{room.name}</h2><p className="with-icon"><MapPin size={14} aria-hidden="true" /> Кабинет {room.code}, 1 этаж</p></div>
        <RoomIcon room={room} />
      </div>
      <RoomFeatures room={room} />
      <div className="schedule">
        <div className="schedule-heading"><h3>Занятость</h3><span>{formatDate(date, { day: 'numeric', month: 'long' })}</span></div>
        <div className="schedule-track" aria-hidden="true">
          {bookings.map(({ id, start, end }) => (
            <span
              key={id}
              title={`${start}–${end}`}
              style={{
                left: `${(timeToMinutes(start) - OPENING_MINUTE) / WORKDAY_MINUTES * 100}%`,
                width: `${(timeToMinutes(end) - timeToMinutes(start)) / WORKDAY_MINUTES * 100}%`,
              }}
            />
          ))}
        </div>
        <div className="schedule-ticks" aria-hidden="true">{scheduleTicks.map((tick) => <span key={tick}>{tick}</span>)}</div>
        {bookings.length ? (
          <div className="schedule-intervals">
            {bookings.map(({ id, start, end }) => <span className="period" key={id}><span className="dot red" /> Занято {start}–{end}</span>)}
          </div>
        ) : <p className="schedule-free"><span className="dot green" /> Свободно с {OPENING_TIME} до {CLOSING_TIME}</p>}
      </div>
    </section>
  );
}

function BookingForm({ room, date, user, onCreate, onSaveUser }) {
  const [name, setName] = useState('');
  const [start, setStart] = useState(OPENING_TIME);
  const [end, setEnd] = useState('10:00');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);

  function resetFeedback() {
    setError('');
    setCreated(false);
  }

  async function submit(event) {
    event.preventDefault();
    resetFeedback();
    setPending(true);
    try {
      validateTime(date, start, end);
      const profile = user ?? await onSaveUser(name);
      await onCreate({ roomId: room.id, date, start, end, user: profile });
      setCreated(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="booking-form stack" onSubmit={submit} noValidate>
      <h3>Время посещения</h3>
      <div className="time-fields">
        <label className="field">
          Начало
          <input required type="time" min={OPENING_TIME} max={CLOSING_TIME} value={start} onChange={(event) => { setStart(event.target.value); resetFeedback(); }} />
        </label>
        <label className="field">
          Окончание
          <input required type="time" min={OPENING_TIME} max={CLOSING_TIME} value={end} onChange={(event) => { setEnd(event.target.value); resetFeedback(); }} />
        </label>
      </div>
      {!user && (
        <label className="field">
          Ваше имя
          <input required maxLength={60} placeholder="Например, Анна" value={name} onChange={(event) => { setName(event.target.value); resetFeedback(); }} />
        </label>
      )}
      <p className="form-hours with-icon"><Clock3 size={15} aria-hidden="true" /> Рабочее время {OPENING_TIME}–{CLOSING_TIME}</p>
      {error && <p className="form-message error" role="alert">{error}</p>}
      {created && <p className="form-message success" role="status">Бронирование создано. <Link to="/my-bookings">Мои бронирования</Link></p>}
      <button className="button primary book-button" disabled={pending || created}>
        <CalendarCheck size={18} aria-hidden="true" /> {pending ? 'Бронируем…' : 'Забронировать'} <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}

export default function Booking({ rooms, bookings, user, onCreate, onSaveUser }) {
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(DEMO_DATE);
  const calendarPanel = useRef(null);
  const room = rooms.find(({ id }) => id === params.get('room')) ?? rooms[0];
  const roomBookings = bookings.filter((item) => item.roomId === room?.id && item.status === ACTIVE);
  const dailyBookings = roomBookings.filter((item) => item.date === date).sort(compareBookings);

  function selectRoom(id) {
    setParams({ room: id }, { replace: true });
    if (window.matchMedia('(max-width: 925px)').matches) {
      calendarPanel.current?.scrollIntoView({ block: 'start' });
    }
  }

  return (
    <>
      <PageTitle title="Бронирование">Выберите помещение на схеме, дату и время посещения.</PageTitle>
      {room && (
        <div className="booking-layout">
          <div className="booking-left">
            <FloorPlan rooms={rooms} room={room} onSelect={selectRoom} />
            <DailySchedule room={room} date={date} bookings={dailyBookings} />
          </div>
          <section ref={calendarPanel} className="panel panel-padding booking-right">
            <div className="panel-heading"><div><h2>Дата и время</h2><p>{room.name}</p></div></div>
            <Calendar date={date} onChange={setDate} roomBookings={roomBookings} />
            <BookingForm key={`${room.id}/${date}`} room={room} date={date} user={user} onCreate={onCreate} onSaveUser={onSaveUser} />
          </section>
        </div>
      )}
    </>
  );
}
