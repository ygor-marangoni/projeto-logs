import { users } from '../data/users.js';

export function authenticate(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = users.find((candidate) => candidate.email === normalizedEmail && candidate.password === String(password || ''));
  if (!user) return null;
  const { password: _password, ...safeUser } = user;
  return safeUser;
}
