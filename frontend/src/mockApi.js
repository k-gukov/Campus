import { ACTIVE, CANCELLED, initialBookings, rooms, validateTime } from './data.js';

export const BOOKINGS_KEY = 'campus.bookings';

export function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

export function withStorageLock(task) {
  // Web Locks keeps the local read/check/write sequence atomic across tabs.
  return globalThis.navigator?.locks ? navigator.locks.request('campus-storage', task) : task();
}

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getBookings() {
  return readStorage(BOOKINGS_KEY, initialBookings);
}

export const mockApi = {
  async getRooms() {
    return rooms;
  },

  async getBookings() {
    return getBookings();
  },

  async createBooking({ roomId, date, start, end, user }) {
    if (!user?.id) throw new Error('Укажите имя пользователя.');
    if (!rooms.some((room) => room.id === roomId)) throw new Error('Выберите помещение.');
    validateTime(date, start, end);

    return withStorageLock(() => {
      const bookings = getBookings();
      const conflict = bookings.find((booking) => (
        booking.status === ACTIVE && booking.roomId === roomId && booking.date === date
        && start < booking.end && end > booking.start
      ));
      if (conflict) {
        throw new Error(`Помещение уже забронировано на ${conflict.start}–${conflict.end}. Выберите другое время.`);
      }

      const booking = {
        id: newId(), roomId, date, start, end, userId: user.id, userName: user.name, status: ACTIVE,
      };
      writeStorage(BOOKINGS_KEY, [...bookings, booking]);
      return booking;
    });
  },

  async cancelBooking(id, userId) {
    return withStorageLock(() => {
      const bookings = getBookings();
      const booking = bookings.find((item) => item.id === id && item.userId === userId);
      if (!booking) throw new Error('Бронирование недоступно.');
      const cancelled = { ...booking, status: CANCELLED };
      writeStorage(BOOKINGS_KEY, bookings.map((item) => item.id === id ? cancelled : item));
      return cancelled;
    });
  },
};
