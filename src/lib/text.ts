/** Remove acentos e normaliza para busca/slug. */
export function normalize(input: string): string {
  return input.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function slugify(input: string): string {
  return normalize(input.replace(/×/g, 'x').replace(/\//g, '-'))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-')
    .slice(0, 120);
}

export function onlyDigits(input: string): string {
  return input.replace(/\D/g, '');
}

/** Formata telefone brasileiro para exibição: (71) 99999-9999. */
export function formatPhone(input: string): string {
  const d = onlyDigits(input).replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return input;
}

/** Link wa.me com mensagem pré-preenchida. Retorna null se o número for inválido. */
export function whatsappLink(number: string, message?: string): string | null {
  let d = onlyDigits(number);
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (d.length < 12) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${d}${text}`;
}

export function telLink(number: string): string | null {
  const d = onlyDigits(number);
  return d.length >= 10 ? `tel:+${d.length <= 11 ? `55${d}` : d}` : null;
}

export function pluralize(n: number, singular: string, plural: string): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? singular : plural}`;
}

export function formatDateTime(iso: string): string {
  // As datas do D1 são gravadas em UTC (datetime('now')).
  const date = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  return date.toLocaleString('pt-BR', { timeZone: 'America/Bahia', dateStyle: 'short', timeStyle: 'short' });
}
