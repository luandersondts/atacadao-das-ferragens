import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { db } from '../../lib/db';
import { clientFingerprint, rateLimit, verifyTurnstile } from '../../lib/security';
import { contactSchema, fieldErrors } from '../../lib/validation';

function respond(request: Request, status: number, body: { ok: boolean; error?: string; fields?: Record<string, string> }) {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  if (wantsJson) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
  // Fallback sem JavaScript: volta para a página de contato com o resultado.
  const target = body.ok
    ? '/contato?enviado=1'
    : `/contato?erro=${encodeURIComponent(body.error ?? Object.values(body.fields ?? {})[0] ?? 'Verifique os campos.')}`;
  return new Response(null, { status: 303, headers: { Location: target } });
}

export const POST: APIRoute = async ({ request }) => {
  const type = request.headers.get('content-type') ?? '';
  if (!type.includes('multipart/form-data') && !type.includes('application/x-www-form-urlencoded')) {
    return respond(request, 415, { ok: false, error: 'Formato de envio não suportado.' });
  }

  let fd: FormData;
  try {
    fd = await request.formData();
  } catch {
    return respond(request, 400, { ok: false, error: 'Não foi possível ler o formulário.' });
  }

  // Honeypot: robôs costumam preencher todos os campos. Fingimos sucesso.
  if (String(fd.get('website') ?? '').trim() !== '') return respond(request, 200, { ok: true });

  const raw = Object.fromEntries(['name', 'email', 'phone', 'store_id', 'product_id', 'subject', 'message', 'consent'].map((k) => [k, fd.get(k) ?? '']));
  if (!raw.consent) delete raw.consent;
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return respond(request, 422, { ok: false, error: 'Revise os campos destacados.', fields: fieldErrors(parsed.error) });
  }

  const fp = await clientFingerprint(request);
  if (!(await rateLimit(`contact:${fp}`, 5, 60 * 60))) {
    return respond(request, 429, { ok: false, error: 'Muitas mensagens em pouco tempo. Tente novamente mais tarde ou fale pelo WhatsApp.' });
  }

  const tokenOk = await verifyTurnstile(String(fd.get('cf-turnstile-response') ?? '') || null, env.TURNSTILE_SECRET_KEY, request);
  if (!tokenOk) return respond(request, 400, { ok: false, error: 'Não foi possível confirmar que você não é um robô. Tente novamente.' });

  const d = parsed.data;
  try {
    // Garante que loja/produto informados existem (evita referências inválidas).
    const [store, product] = await Promise.all([
      d.store_id ? db().prepare('SELECT id FROM stores WHERE id = ?').bind(d.store_id).first<{ id: number }>() : null,
      d.product_id ? db().prepare('SELECT id FROM products WHERE id = ?').bind(d.product_id).first<{ id: number }>() : null,
    ]);
    await db()
      .prepare(
        `INSERT INTO messages (name, email, phone, store_id, product_id, subject, message, ip_hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(d.name, d.email.toLowerCase(), d.phone, store?.id ?? null, product?.id ?? null, d.subject, d.message, fp)
      .run();
  } catch (err) {
    console.error('contact insert failed', err);
    return respond(request, 500, { ok: false, error: 'Erro ao registrar sua mensagem. Tente novamente em instantes.' });
  }

  return respond(request, 200, { ok: true });
};

export const ALL: APIRoute = () => new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
