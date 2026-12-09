import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

/** Serve as imagens enviadas pelo painel (armazenadas no R2). */
export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key ?? '';
  if (!/^products\/[A-Za-z0-9_-]+\.(webp|jpg|png)$/.test(key)) return new Response('Not found', { status: 404 });

  const object = await env.MEDIA.get(key, { onlyIf: request.headers });
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');
  // R2 devolve o objeto sem corpo quando a condição (If-None-Match) é satisfeita.
  if (!('body' in object) || !object.body) return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
};
