export const OPENING_TIME = '09:00';
export const CLOSING_TIME = '18:00';
export const DEMO_DATE = '2026-12-08';
export const ACTIVE = 'active';
export const CANCELLED = 'cancelled';

export const rooms = [
  { id: 'coworking-a', name: 'Коворкинг А', code: '101', capacity: 8, equipment: ['Wi-Fi', 'экран'] },
  { id: 'coworking-b', name: 'Коворкинг Б', code: '102', capacity: 12, equipment: ['Wi-Fi', 'проектор'] },
  { id: 'meeting', name: 'Переговорная', code: '103', capacity: 4, equipment: ['экран'] },
  { id: 'reading', name: 'Читальный зал', code: '104', capacity: 20, equipment: ['Wi-Fi'] },
  { id: 'project', name: 'Проектная аудитория', code: '105', capacity: 10, equipment: ['доска'] },
];

export const initialBookings = [
  { id: 'demo-1', roomId: 'coworking-a', date: DEMO_DATE, start: '12:00', end: '13:00' },
  { id: 'demo-2', roomId: 'meeting', date: DEMO_DATE, start: '14:00', end: '15:00' },
].map((booking) => ({
  ...booking,
  userId: 'demo-user',
  userName: 'Учебный офис',
  status: ACTIVE,
}));

export function timeToMinutes(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export const OPENING_MINUTE = timeToMinutes(OPENING_TIME);
export const WORKDAY_MINUTES = timeToMinutes(CLOSING_TIME) - OPENING_MINUTE;

export function toDateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseDate(date) {
  return new Date(`${date}T00:00:00`);
}

export function formatDate(date, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('ru-RU', options).format(parseDate(date));
}

export function compareBookings(a, b) {
  return `${a.date}T${a.start}`.localeCompare(`${b.date}T${b.start}`);
}

export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours > 0 && `${hours} ч`, (remainder > 0 || !hours) && `${remainder} мин`]
    .filter(Boolean).join(' ');
}

export function validateTime(date, start, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || toDateKey(parseDate(date)) !== date) {
    throw new Error('Выберите корректную дату.');
  }
  const startMinute = timeToMinutes(start);
  const endMinute = timeToMinutes(end);
  if (!Number.isFinite(startMinute) || !Number.isFinite(endMinute)) {
    throw new Error('Укажите время начала и окончания.');
  }
  if (endMinute <= startMinute) throw new Error('Время окончания должно быть позже начала.');
  if (startMinute < OPENING_MINUTE || endMinute > OPENING_MINUTE + WORKDAY_MINUTES) {
    throw new Error('Выберите время в пределах 09:00–18:00.');
  }
}
