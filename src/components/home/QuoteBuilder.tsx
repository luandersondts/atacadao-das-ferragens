/**
 * Orçamento pelo WhatsApp: o visitante monta a lista (catálogo ou texto livre), escolhe a unidade
 * e a mensagem abre pronta no WhatsApp dela. Sem WhatsApp cadastrado, segue para o formulário.
 */
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Minus, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { normalize } from '../../lib/text';
import { clearQuote, onQuoteChange, quoteMessage, readQuote, removeFromQuote, updateQuoteItem, addToQuote, type QuoteItem } from '../../lib/quote';
import { productHref, type MiniProduct } from './catalog-types';
import type { StoreView } from './store-types';

const WhatsIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01zm-7.01 15.24c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c.02 4.54-3.68 8.23-8.22 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43s.17-.25.25-.41.04-.31-.02-.43-.56-1.34-.76-1.84c-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18s-.22-.16-.47-.28z" />
  </svg>
);

export default function QuoteBuilder({ products, stores }: { products: MiniProduct[]; stores: StoreView[] }) {
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [q, setQ] = useState('');
  const [notes, setNotes] = useState('');
  const [name, setName] = useState('');
  const waStores = useMemo(() => stores.filter((s) => s.waDigits), [stores]);
  const [storeId, setStoreId] = useState<number | ''>(waStores.length === 1 ? waStores[0].id : '');
  const [error, setError] = useState('');

  useEffect(() => {
    setItems(readQuote());
    setHydrated(true);
    return onQuoteChange(setItems);
  }, []);

  const bySlug = useMemo(() => new Map(products.map((p) => [p.s, p])), [products]);

  const suggestions = useMemo(() => {
    const tokens = normalize(q).split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    return products.filter((p) => tokens.every((t) => normalize(`${p.n} ${p.c ?? ''} ${p.cn}`).includes(t))).slice(0, 6);
  }, [q, products]);

  const store = waStores.find((s) => s.id === storeId) ?? null;
  const message = quoteMessage(items, { name, notes, store: store ? `${store.name} (${store.city})` : undefined });
  const empty = items.length === 0 && !notes.trim();

  const sendWhatsapp = () => {
    if (empty) return setError('Adicione pelo menos um item ou descreva o que precisa.');
    if (!store) return setError('Escolha a unidade que vai receber o pedido.');
    setError('');
    window.open(`https://wa.me/${store.waDigits}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  };

  const formHref = `/contato?assunto=orcamento&mensagem=${encodeURIComponent(message.slice(0, 2800))}`;

  return (
    <MotionConfig reducedMotion="user">
      <div className="quote">
        <div className="quote__list-wrap">
          <div className="quote__search">
            <label htmlFor="quote-q" className="visually-hidden">
              Adicionar produto do catálogo
            </label>
            <Search size={18} aria-hidden="true" className="quote__search-icon" />
            <input
              id="quote-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Adicionar produto: nome ou código"
              autoComplete="off"
              maxLength={80}
              aria-autocomplete="list"
              aria-controls="quote-suggest"
            />
            {suggestions.length > 0 && (
              <ul id="quote-suggest" className="quote__suggest" role="list">
                {suggestions.map((p) => (
                  <li key={p.s}>
                    <button
                      type="button"
                      onClick={() => {
                        addToQuote({ slug: p.s, name: p.n, code: p.c, category: p.cn, url: productHref(p), image: p.img, color: null });
                        setQ('');
                      }}
                    >
                      {p.img && <img src={p.img} alt="" width="48" height="36" loading="lazy" />}
                      <span>
                        <strong>{p.n}</strong>
                        <span className="mono">
                          {p.cn}
                          {p.c ? ` · ${p.c}` : ''}
                        </span>
                      </span>
                      <Plus size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="quote__head mono">
            <span>Itens da lista</span>
            <span>{items.length}</span>
          </div>

          {hydrated && items.length === 0 ? (
            <p className="quote__empty">
              Sua lista está vazia. Busque acima ou use o botão <strong>“Orçamento”</strong> nos produtos do catálogo.
            </p>
          ) : (
            <ul className="quote__items" role="list">
              <AnimatePresence initial={false}>
                {items.map((it) => {
                  const p = bySlug.get(it.slug);
                  const colors = p?.col ?? [];
                  return (
                    <motion.li
                      key={`${it.slug}-${it.color ?? ''}`}
                      layout
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 12 }}
                      className="quote__item"
                    >
                      {it.image ? <img src={it.image} alt="" width="64" height="48" loading="lazy" /> : <span className="quote__noimg" />}
                      <div className="quote__item-main">
                        <a href={it.url}>{it.name}</a>
                        <span className="mono">
                          {it.category}
                          {it.code ? ` · ${it.code}` : ''}
                        </span>
                        {colors.length > 0 && (
                          <select
                            className="quote__color"
                            value={it.color ?? ''}
                            onChange={(e) => updateQuoteItem(it.slug, it.color, { color: e.target.value || null })}
                            aria-label={`Acabamento de ${it.name}`}
                          >
                            <option value="">Acabamento a definir</option>
                            {colors.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="quote__qty" role="group" aria-label={`Quantidade de ${it.name}`}>
                        <button type="button" onClick={() => updateQuoteItem(it.slug, it.color, { qty: it.qty - 1 })} aria-label="Diminuir" disabled={it.qty <= 1}>
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={9999}
                          value={it.qty}
                          onChange={(e) => updateQuoteItem(it.slug, it.color, { qty: Number(e.target.value) })}
                          aria-label="Quantidade"
                        />
                        <button type="button" onClick={() => updateQuoteItem(it.slug, it.color, { qty: it.qty + 1 })} aria-label="Aumentar">
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <button type="button" className="quote__remove" onClick={() => removeFromQuote(it.slug, it.color)} aria-label={`Remover ${it.name}`}>
                        <X size={16} aria-hidden="true" />
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
          {items.length > 0 && (
            <button type="button" className="quote__clear" onClick={() => confirm('Limpar todos os itens da lista?') && clearQuote()}>
              <Trash2 size={14} aria-hidden="true" /> Limpar lista
            </button>
          )}
        </div>

        <div className="quote__send">
          <div className="field">
            <label htmlFor="quote-notes">
              Medidas, quantidades e itens fora do catálogo <span className="optional">(opcional)</span>
            </label>
            <textarea id="quote-notes" className="textarea" rows={4} maxLength={1200} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: vidro temperado 8 mm incolor 1,20 × 2,10 m (2 peças)" />
          </div>
          <div className="field">
            <label htmlFor="quote-name">
              Seu nome <span className="optional">(opcional)</span>
            </label>
            <input id="quote-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
          </div>

          {waStores.length > 0 ? (
            <>
              <fieldset className="quote__stores">
                <legend>Unidade que recebe o pedido</legend>
                {waStores.map((s) => (
                  <label key={s.id} className="quote__store" data-checked={storeId === s.id || undefined}>
                    <input type="radio" name="quote-store" value={s.id} checked={storeId === s.id} onChange={() => setStoreId(s.id)} />
                    <span>
                      <strong>{s.name}</strong>
                      <span className="mono">{s.city}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}
              <button type="button" className="btn btn--block quote__wa" onClick={sendWhatsapp}>
                <WhatsIcon /> Enviar pedido pelo WhatsApp
              </button>
              <p className="quote__hint">O WhatsApp abre com a mensagem pronta. Nada é enviado sem a sua confirmação.</p>
            </>
          ) : (
            <>
              <p className="quote__notice">
                Os números de WhatsApp das unidades estão sendo cadastrados. Por enquanto, envie a lista pelo formulário: ela já vai preenchida.
              </p>
              <a className={`btn btn--block${empty ? ' is-disabled' : ''}`} href={empty ? undefined : formHref} aria-disabled={empty || undefined}>
                <Send size={18} aria-hidden="true" /> Enviar lista pelo formulário
              </a>
              {empty && <p className="quote__hint">Adicione itens ou descreva o que precisa para continuar.</p>}
            </>
          )}

          <details className="quote__preview">
            <summary>Ver mensagem</summary>
            <pre>{message}</pre>
          </details>
        </div>
      </div>
    </MotionConfig>
  );
}
