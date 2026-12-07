import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { BarChart3, CalendarDays, ChevronDown, Clock3, House, LibraryBig, ListChecks, UserRound } from 'lucide-react';
import { api } from './api.js';
import { Modal } from './components.jsx';
import Home from './pages/Home.jsx';
import Booking from './pages/Booking.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Statistics from './pages/Statistics.jsx';

const navigation = [
  { path: '/', title: 'Главная', icon: House },
  { path: '/booking', title: 'Бронирование', icon: CalendarDays },
  { path: '/my-bookings', title: 'Мои бронирования', icon: ListChecks },
  { path: '/statistics', title: 'Статистика', icon: BarChart3 },
];

function ProfileDialog({ user, onSave, onClose }) {
  const [name, setName] = useState(user?.name ?? '');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      await onSave(name);
      onClose();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title={user ? 'Сменить пользователя' : 'Указать имя'} onClose={onClose}>
      <p>Введите условное имя, чтобы создавать и просматривать свои бронирования.</p>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          Ваше имя
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, Анна" maxLength={60} required />
        </label>
        {error && <p className="form-message error" role="alert">{error}</p>}
        <button className="button primary" disabled={pending}>{pending ? 'Сохраняем…' : 'Сохранить имя'}</button>
      </form>
    </Modal>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const page = navigation.find(({ path }) => path === pathname) ?? navigation[0];
  const [user, setUser] = useState(() => api.getCurrentUser());
  const [profileOpen, setProfileOpen] = useState(false);
  const [data, setData] = useState({ rooms: [], bookings: [], loading: true, error: '' });
  const readVersion = useRef(0);

  async function loadData() {
    const version = ++readVersion.current;
    try {
      const [rooms, bookings] = await Promise.all([api.getRooms(), api.getBookings()]);
      if (version === readVersion.current) setData({ rooms, bookings, loading: false, error: '' });
    } catch (error) {
      if (version === readVersion.current) {
        setData((current) => ({ ...current, loading: false, error: error.message }));
      }
    }
  }

  useEffect(() => {
    loadData();
    return api.subscribe(loadData, setUser);
  }, []);

  useEffect(() => {
    document.title = `${page.title} — Студпространство`;
    window.scrollTo(0, 0);
  }, [page]);

  async function saveUser(name) {
    const profile = await api.saveUser(name);
    setUser(profile);
    return profile;
  }

  async function createBooking(details) {
    try {
      return await api.createBooking(details);
    } finally {
      await loadData();
    }
  }

  async function cancelBooking(id) {
    await api.cancelBooking(id, user.id);
    await loadData();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <span className="brand-mark"><LibraryBig size={23} strokeWidth={2.2} aria-hidden="true" /></span>
          <span>Студпространство<small>Сервис бронирования</small></span>
        </Link>
        <nav className="nav" aria-label="Основная навигация">
          {navigation.map(({ path, title, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className="nav-link">
              <Icon size={19} aria-hidden="true" /><span>{title}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-hours">
          <div className="hours-icon"><Clock3 size={18} aria-hidden="true" /></div>
          <div><strong>09:00–18:00</strong><small>Ежедневно</small></div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <span className="breadcrumb">{page.title}</span>
          <button type="button" className="profile-button" onClick={() => setProfileOpen(true)}>
            <span className="avatar" aria-hidden="true">
              {user ? user.name.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase() : <UserRound size={17} />}
            </span>
            <span>{user?.name ?? 'Гость'}</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
        </header>
        <main className="content">
          {data.loading ? <p className="panel state-panel" role="status">Загружаем помещения и бронирования…</p> : (
            <>
              {data.error && (
                <div className="form-message error data-error" role="alert">
                  <span>{data.error}</span>
                  <button type="button" className="button secondary" onClick={loadData}>Повторить</button>
                </div>
              )}
              <Routes>
                <Route path="/" element={<Home rooms={data.rooms} />} />
                <Route path="/booking" element={<Booking {...data} user={user} onSaveUser={saveUser} onCreate={createBooking} />} />
                <Route path="/my-bookings" element={
                  <MyBookings {...data} user={user} onProfile={() => setProfileOpen(true)} onCancel={cancelBooking} />
                } />
                <Route path="/statistics" element={<Statistics {...data} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </>
          )}
        </main>
      </div>
      {profileOpen && <ProfileDialog user={user} onSave={saveUser} onClose={() => setProfileOpen(false)} />}
    </div>
  );
}
