import { CANCELLED, validateTime } from './data.js';
import { BOOKINGS_KEY, mockApi, newId, readStorage, withStorageLock, writeStorage } from './mockApi.js';

const API_URL = import.meta.env?.VITE_API_URL?.trim().replace(/\/+$/, '') ?? '';
const USERS_KEY = 'campus.users';
const CURRENT_USER_KEY = 'campus.currentUser';

async function request(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Не удалось связаться с сервером. Попробуйте ещё раз.');
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    if (result?.message) throw new Error(result.message);
    if (response.status === 409) throw new Error('Это время уже занято. Выберите другой интервал.');
    throw new Error('Сервер не смог выполнить запрос.');
  }
  return result;
}

export const api = {
  getRooms: () => API_URL ? request('/rooms') : mockApi.getRooms(),
  getBookings: () => API_URL ? request('/bookings') : mockApi.getBookings(),

  getCurrentUser() {
    const id = readStorage(CURRENT_USER_KEY, null);
    return readStorage(USERS_KEY, []).find((user) => user.id === id) ?? null;
  },

  async saveUser(name) {
    const displayName = name.trim().replace(/\s+/g, ' ');
    if (!displayName || displayName.length > 60) throw new Error('Введите имя длиной от 1 до 60 символов.');

    const user = await withStorageLock(() => {
      const users = readStorage(USERS_KEY, []);
      const existing = users.find(({ name }) => name.toLowerCase() === displayName.toLowerCase());
      if (existing) return existing;
      const created = { id: newId(), name: displayName };
      writeStorage(USERS_KEY, [...users, created]);
      return created;
    });

    if (API_URL) await request(`/users/${encodeURIComponent(user.id)}`, 'PUT', user);
    writeStorage(CURRENT_USER_KEY, user.id);
    return user;
  },

  async createBooking({ roomId, date, start, end, user }) {
    if (!API_URL) return mockApi.createBooking({ roomId, date, start, end, user });
    validateTime(date, start, end);
    await request(`/users/${encodeURIComponent(user.id)}`, 'PUT', user);
    return request('/bookings', 'POST', { roomId, date, start, end, userId: user.id, userName: user.name });
  },

  cancelBooking(id, userId) {
    return API_URL
      ? request(`/bookings/${encodeURIComponent(id)}`, 'PATCH', { userId, status: CANCELLED })
      : mockApi.cancelBooking(id, userId);
  },

  subscribe(onBookingsChange, onUserChange) {
    function handleStorage(event) {
      if (event.key === BOOKINGS_KEY || event.key === null) onBookingsChange();
      if (event.key === CURRENT_USER_KEY || event.key === USERS_KEY || event.key === null) {
        onUserChange(api.getCurrentUser());
      }
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  },
};
