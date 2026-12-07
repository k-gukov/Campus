import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock3, MapPin } from 'lucide-react';
import { RoomFeatures, RoomIcon } from '../components.jsx';
import heroImage from '../assets/study-commons.webp';

export default function Home({ rooms }) {
  return (
    <>
      <section className="hero">
        <img src={heroImage} alt="" fetchPriority="high" />
        <div className="hero-content">
          <div className="hero-kicker"><Clock3 size={15} aria-hidden="true" /> Ежедневно с 09:00 до 18:00</div>
          <h1>Место для<br />ваших идей</h1>
          <p>Бронируйте помещения университета для учёбы, встреч и командной работы.</p>
          <Link className="button primary hero-button" to="/booking">Выбрать помещение <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="catalog" aria-labelledby="catalog-title">
        <div className="section-heading">
          <div><h2 id="catalog-title">Помещения кампуса</h2><p>Все помещения находятся на 1-м этаже учебного корпуса.</p></div>
          <Link to="/booking" className="text-link">Схема этажа <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="room-grid">
          {rooms.map((room) => (
            <Link to={`/booking?room=${encodeURIComponent(room.id)}`} className="panel room-card" key={room.id}>
              <div className="room-card-heading">
                <RoomIcon room={room} />
                <div><h3>{room.name}</h3><span className="room-location"><MapPin size={13} aria-hidden="true" /> Кабинет {room.code}</span></div>
                <ArrowRight className="room-arrow" size={18} aria-hidden="true" />
              </div>
              <RoomFeatures room={room} />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
