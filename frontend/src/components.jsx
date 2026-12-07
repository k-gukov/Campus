import React, { useEffect, useRef } from 'react';
import {
  BookOpen, GraduationCap, Laptop, Monitor, Presentation, Projector, Users, Wifi, X,
} from 'lucide-react';

const roomStyles = {
  'coworking-a': [Laptop, 'blue'],
  'coworking-b': [Projector, 'violet'],
  meeting: [Users, 'green'],
  reading: [BookOpen, 'amber'],
  project: [GraduationCap, 'rose'],
};

const equipmentIcons = { 'Wi-Fi': Wifi, экран: Monitor, проектор: Projector, доска: Presentation };

export function RoomIcon({ room }) {
  const [Icon, color] = roomStyles[room.id] ?? [Users, 'blue'];
  return <span className={`room-icon ${color}`}><Icon size={20} aria-hidden="true" /></span>;
}

export function formatCapacity(capacity) {
  const lastTwo = capacity % 100;
  const last = capacity % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return `${capacity} мест`;
  if (last === 1) return `${capacity} место`;
  if (last >= 2 && last <= 4) return `${capacity} места`;
  return `${capacity} мест`;
}

export function RoomFeatures({ room }) {
  return (
    <div className="room-features">
      <span><Users size={15} aria-hidden="true" /> {formatCapacity(room.capacity)}</span>
      {room.equipment.map((item) => {
        const Icon = equipmentIcons[item];
        return <span key={item}>{Icon && <Icon size={15} aria-hidden="true" />} {item}</span>;
      })}
    </div>
  );
}

export function PageTitle({ title, children, action }) {
  return (
    <div className="page-title">
      <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
      {action}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label="Закрыть" onClick={onClose}><X size={20} /></button>
      </div>
      {children}
    </dialog>
  );
}
