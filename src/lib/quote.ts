/**
 * Lista de orçamento do visitante (somente no navegador, em localStorage).
 * Usada pelo botão "Adicionar ao orçamento", pelo contador do cabeçalho e pela página /orcamento.
 */
export interface QuoteItem {
  slug: string;
  name: string;
  code: string | null;
  category: string;
  url: string;
  image: string | null;
  color: string | null;
  qty: number;
}

const KEY = 'af-orcamento-v1';
const EVENT = 'af:quote-change';
const MAX_ITEMS = 60;

const keyOf = (i: Pick<QuoteItem, 'slug' | 'color'>) => `${i.slug}::${i.color ?? ''}`;

export function readQuote(): QuoteItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((i) => i && typeof i.slug === 'string' && typeof i.name === 'string')
      .map((i) => ({ ...i, qty: clampQty(i.qty) }))
      .slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

function write(items: QuoteItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch {
    /* armazenamento indisponível (modo privado): a lista vale só para esta página */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: items }));
}

export function clampQty(n: unknown): number {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(9999, Math.max(1, v)) : 1;
}

export function addToQuote(item: Omit<QuoteItem, 'qty'> & { qty?: number }) {
  const items = readQuote();
  const k = keyOf(item);
  const found = items.find((i) => keyOf(i) === k);
  if (found) found.qty = clampQty(found.qty + (item.qty ?? 1));
  else items.push({ ...item, qty: clampQty(item.qty ?? 1) });
  write(items);
}

export function updateQuoteItem(slug: string, color: string | null, patch: Partial<Pick<QuoteItem, 'qty' | 'color'>>) {
  const items = readQuote();
  const k = keyOf({ slug, color });
  const it = items.find((i) => keyOf(i) === k);
  if (!it) return;
  if (patch.qty !== undefined) it.qty = clampQty(patch.qty);
  if (patch.color !== undefined) it.color = patch.color;
  // mescla itens que passaram a ter a mesma cor
  const merged: QuoteItem[] = [];
  for (const i of items) {
    const m = merged.find((x) => keyOf(x) === keyOf(i));
    if (m) m.qty = clampQty(m.qty + i.qty);
    else merged.push(i);
  }
  write(merged);
}

export function removeFromQuote(slug: string, color: string | null) {
  write(readQuote().filter((i) => keyOf(i) !== keyOf({ slug, color })));
}

export function clearQuote() {
  write([]);
}

export function quoteCount(items = readQuote()): number {
  return items.length;
}

export function onQuoteChange(cb: (items: QuoteItem[]) => void): () => void {
  const h = () => cb(readQuote());
  window.addEventListener(EVENT, h);
  // sincroniza entre abas
  const s = (e: StorageEvent) => e.key === KEY && h();
  window.addEventListener('storage', s);
  return () => {
    window.removeEventListener(EVENT, h);
    window.removeEventListener('storage', s);
  };
}

/** Texto da mensagem enviada pelo WhatsApp (ou pelo formulário). */
export function quoteMessage(items: QuoteItem[], opts: { name?: string; notes?: string; store?: string }): string {
  const lines = ['Olá! Gostaria de um orçamento:', ''];
  items.forEach((i, n) => {
    const code = i.code ? ` (cód. ${i.code})` : '';
    const color = i.color ? ` — ${i.color}` : '';
    lines.push(`${n + 1}. ${i.qty}× ${i.name}${code}${color}`);
  });
  if (opts.notes?.trim()) lines.push('', `Observações: ${opts.notes.trim()}`);
  if (opts.store) lines.push('', `Unidade: ${opts.store}`);
  if (opts.name?.trim()) lines.push('', `Nome: ${opts.name.trim()}`);
  return lines.join('\n');
}
