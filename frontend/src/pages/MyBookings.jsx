import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, ListChecks, UserRound } from 'lucide-react';
import { Modal, PageTitle, RoomIcon } from '../components.jsx';
import { ACTIVE, CANCELLED, compareBookings, formatDate } from '../data.js';

const filters = [
  ['all', 'Все'],
  [ACTIVE, 'Активные'],
  [CANCELLED, 'Отменённые'],
];

function CancelDialog({ booking, room, onCancel, onClose }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setPending(true);
    setError('');
    try {
      await onCancel(booking.id);
      onClose();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Отменить бронирование?" onClose={onClose}>
      <p>{room?.name ?? booking.roomId} · {formatDate(booking.date)} · {booking.start}–{booking.end}</p>
      {error && <p className="form-message error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onClose}>Оставить</button>
        <button type="button" className="button danger" disabled={pending} onClick={confirm}>{pending ? 'Отменяем…' : 'Отменить бронирование'}</button>
      </div>
    </Modal>
  );
}

export default function MyBookings({ rooms, bookings, user, onCancel, onProfile }) {
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const byId = Object.fromEntries(rooms.map((room) => [room.id, room]));
  const ownBookings = bookings.filter((booking) => booking.userId === user?.id).sort((a, b) => compareBookings(b, a));
  const visible = ownBookings.filter((booking) => filter === 'all' || filter === booking.status);

  return (
    <>
      <PageTitle
        title="Мои бронирования"
        action={user && <Link to="/booking" className="button primary">Новое бронирование <ArrowRight size={17} aria-hidden="true" /></Link>}
      >Просматривайте и отменяйте свои заявки на посещение.</PageTitle>
      {!user ? (
        <div className="panel empty-state">
          <span className="empty-icon"><UserRound size={25} aria-hidden="true" /></span>
          <h2>Укажите своё имя</h2>
          <p>Ваши бронирования отобразятся под тем же именем, которое вы указали при создании.</p>
          <button type="button" className="button primary" onClick={onProfile}>Указать имя</button>
        </div>
      ) : (
        <>
          <div className="filters" role="group" aria-label="Статус бронирования">
            {filters.map(([id, label]) => (
              <button type="button" key={id} aria-pressed={id === filter} onClick={() => setFilter(id)}>
                {label} <span>{id === 'all' ? ownBookings.length : ownBookings.filter((booking) => booking.status === id).length}</span>
              </button>
            ))}
          </div>
          {visible.length ? (
            <div className="bookings-list">
              {visible.map((booking) => {
                const room = byId[booking.roomId];
                const active = booking.status === ACTIVE;
                return (
                  <article className="panel booking-row" key={booking.id}>
                    {room && <RoomIcon room={room} />}
                    <div className="booking-row-info">
                      <h2>{room?.name ?? booking.roomId}</h2>
                      <div className="booking-meta">
                        <span><CalendarDays size={15} aria-hidden="true" /> {formatDate(booking.date)}</span>
                        <span><Clock3 size={15} aria-hidden="true" /> {booking.start}–{booking.end}</span>
                      </div>
                    </div>
                    <span className={`status ${active ? 'confirmed' : 'cancelled'}`}>{active ? 'Активно' : 'Отменено'}</span>
                    {active && <button type="button" className="button secondary" onClick={() => setSelected(booking)}>Отменить</button>}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="panel empty-state">
              <span className="empty-icon"><ListChecks size={25} aria-hidden="true" /></span>
              <h2>{ownBookings.length ? 'Нет бронирований с таким статусом' : 'У вас пока нет бронирований'}</h2>
              {!ownBookings.length && <Link to="/booking" className="button primary">Выбрать помещение <ArrowRight size={17} aria-hidden="true" /></Link>}
            </div>
          )}
        </>
      )}
      {selected && <CancelDialog booking={selected} room={byId[selected.roomId]} onCancel={onCancel} onClose={() => setSelected(null)} />}
    </>
  );
}
