import type { AstroCookies } from 'astro';
import { db } from './db';
import { randomToken, sha256 } from './security';

export interface SessionUser {
  id: number;
  email: string;
  name: string;
}

export const SESSION_COOKIE = 'af_session';
const SESSION_TTL = 60 * 60 * 12; // 12 horas

export async function createSession(cookies: AstroCookies, userId: number): Promise<void> {
  const token = randomToken(32);
  const now = Math.floor(Date.now() / 1000);
  await db().batch([
    db().prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    db()
      .prepare('INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256(token), userId, now + SESSION_TTL, now),
    db().prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").bind(userId),
  ]);
  cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL,
  });
}

export async function getSessionUser(cookies: AstroCookies): Promise<SessionUser | null> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const now = Math.floor(Date.now() / 1000);
  const row = await db()
    .prepare(
      `SELECT u.id, u.email, u.name FROM sessions s JOIN admin_users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
    )
    .bind(await sha256(token), now)
    .first<SessionUser>();
  return row ?? null;
}

export async function destroySession(cookies: AstroCookies): Promise<void> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token) await db().prepare('DELETE FROM sessions WHERE id = ?').bind(await sha256(token)).run();
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** Encerra todas as sessões do usuário, exceto a atual (usado ao trocar a senha). */
export async function destroyOtherSessions(cookies: AstroCookies, userId: number): Promise<void> {
  const token = cookies.get(SESSION_COOKIE)?.value ?? '';
  await db().prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').bind(userId, await sha256(token)).run();
}
