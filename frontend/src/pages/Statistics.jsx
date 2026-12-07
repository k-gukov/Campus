import React, { useState } from 'react';
import { CalendarCheck, CalendarDays, CalendarX, ChartNoAxesColumnIncreasing } from 'lucide-react';
import { PageTitle, RoomIcon } from '../components.jsx';
import { ACTIVE, CANCELLED, DEMO_DATE, WORKDAY_MINUTES, formatDate, formatDuration, timeToMinutes } from '../data.js';

const percent = (part, whole) => whole ? Math.round(part / whole * 100) : 0;

export default function Statistics({ rooms, bookings }) {
  const [date, setDate] = useState(DEMO_DATE);
  const dayBookings = bookings.filter((booking) => booking.date === date);
  const active = dayBookings.filter((booking) => booking.status === ACTIVE);
  const cancelled = dayBookings.filter((booking) => booking.status === CANCELLED);
  const perRoom = rooms.map((room) => {
    const assigned = active.filter((booking) => booking.roomId === room.id);
    const minutes = assigned.reduce((sum, { start, end }) => sum + timeToMinutes(end) - timeToMinutes(start), 0);
    return { room, minutes };
  });
  const totalMinutes = perRoom.reduce((sum, { minutes }) => sum + minutes, 0);
  const metrics = [
    { label: 'Всего заявок', value: dayBookings.length, icon: CalendarDays, color: 'blue' },
    { label: 'Активные', value: active.length, icon: CalendarCheck, color: 'green' },
    { label: 'Отменённые', value: cancelled.length, icon: CalendarX, color: 'rose' },
    { label: 'Занятость', value: `${percent(totalMinutes, rooms.length * WORKDAY_MINUTES)}%`, icon: ChartNoAxesColumnIncreasing, color: 'violet' },
  ];

  return (
    <>
      <PageTitle
        title="Статистика"
        action={
          <label className="field stats-date">Дата
            <input type="date" value={date} onChange={(event) => { if (event.target.value) setDate(event.target.value); }} />
          </label>
        }
      >Бронирования и занятость помещений за выбранный день.</PageTitle>
      <div className="metrics">
        {metrics.map(({ label, value, icon: Icon, color }) => (
          <article className="panel metric" key={label}>
            <span className={`room-icon ${color}`}><Icon size={20} aria-hidden="true" /></span>
            <span className="metric-value">{value}</span>
            <span className="metric-label">{label}</span>
          </article>
        ))}
      </div>
      <section className="panel panel-padding stats-panel">
        <div className="panel-heading">
          <div><h2>Занятость по помещениям</h2><p>Доля забронированного времени из 9 рабочих часов</p></div>
          <span className="floor-label">{formatDate(date, { day: 'numeric', month: 'long' })}</span>
        </div>
        {perRoom.map(({ room, minutes }) => {
          const occupancy = percent(minutes, WORKDAY_MINUTES);
          return (
            <div className="stat-row" key={room.id}>
              <div className="stat-room"><RoomIcon room={room} /><strong>{room.name}</strong></div>
              <div className="stat-track" aria-hidden="true"><span style={{ width: `${occupancy}%` }} /></div>
              <div className="stat-summary"><strong>{occupancy}%</strong><span>{formatDuration(minutes)}</span></div>
            </div>
          );
        })}
      </section>
    </>
  );
}
