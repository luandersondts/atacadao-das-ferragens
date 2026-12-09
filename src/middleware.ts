import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from './lib/auth';
import { env } from 'cloudflare:workers';

const PUBLIC_ADMIN_PATHS = new Set(['/admin/login']);

/*
 * Scripts inline: o Astro injeta pequenos scripts para ativar as ilhas React.
 * Em vez de liberar 'unsafe-inline', cada script inline da página recebe seu hash SHA-256 na CSP.
 */
const hashCache = new Map<string, string>();
const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi;

async function inlineScriptHashes(html: string): Promise<string[]> {
  const out = new Set<string>();
  for (const m of html.matchAll(INLINE_SCRIPT)) {
    const attrs = m[1];
    const body = m[2];
    // blocos de dados (JSON-LD) não são executados e não precisam de hash
    if (/type\s*=\s*["']?application\/(ld\+)?json/i.test(attrs) || !body) continue;
    let h = hashCache.get(body);
    if (!h) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
      h = `'sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}'`;
      if (hashCache.size < 200) hashCache.set(body, h);
    }
    out.add(h);
  }
  return [...out];
}

function securityHeaders(isAdmin: boolean, scriptHashes: string[] = []): Record<string, string> {
  const turnstile = env.TURNSTILE_SITE_KEY ? ' https://challenges.cloudflare.com' : '';
  const hashes = scriptHashes.length ? ` ${scriptHashes.join(' ')}` : '';
  const csp = [
    "default-src 'self'",
    `script-src 'self'${hashes}${turnstile}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    `frame-src https://www.youtube-nocookie.com${turnstile}`,
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  const headers: Record<string, string> = {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  };
  if (isAdmin) {
    headers['Cache-Control'] = 'no-store';
    headers['X-Robots-Tag'] = 'noindex, nofollow';
  }
  return headers;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/api/admin/');

  if (isAdmin && !PUBLIC_ADMIN_PATHS.has(pathname)) {
    const user = await getSessionUser(context.cookies);
    if (!user) {
      if (pathname.startsWith('/api/')) {
        return new Response(JSON.stringify({ error: 'Sessão expirada. Faça login novamente.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const nextUrl = encodeURIComponent(pathname + context.url.search);
      return context.redirect(`/admin/login?next=${nextUrl}`, 303);
    }
    context.locals.user = user;
  }

  let response = await next();
  let hashes: string[] = [];
  if ((response.headers.get('content-type') ?? '').includes('text/html') && response.body) {
    const html = await response.text();
    hashes = await inlineScriptHashes(html);
    response = new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  for (const [k, v] of Object.entries(securityHeaders(isAdmin, hashes))) {
    if (!response.headers.has(k)) response.headers.set(k, v);
  }
  return response;
});
