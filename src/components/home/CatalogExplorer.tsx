/**
 * Explorador do catálogo (home): busca instantânea + filtros por família, cor e novidades.
 * Sem JS, o formulário envia a busca para /produtos (renderizado no servidor).
 */
import { useDeferredValue, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { ArrowRight, Check, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { normalize } from '../../lib/text';
import { swatch } from '../../lib/colors';
import { addToQuote } from '../../lib/quote';
import { productHref, type MiniProduct } from './catalog-types';

const PAGE = 12;

function matches(p: MiniProduct, tokens: string[]) {
  if (!tokens.length) return true;
  const hay = normalize(`${p.n} ${p.c ?? ''} ${p.cn} ${p.f} ${p.col.join(' ')}`);
  return tokens.every((t) => hay.includes(t));
}

export default function CatalogExplorer({ products, families, colors }: { products: MiniProduct[]; families: string[]; colors: string[] }) {
  const [q, setQ] = useState('');
  const [family, setFamily] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [onlyNew, setOnlyNew] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [added, setAdded] = useState<string | null>(null);
  const dq = useDeferredValue(q);

  const results = useMemo(() => {
    const tokens = normalize(dq).split(/\s+/).filter(Boolean);
    return products.filter(
      (p) =>
        (!family || p.f === family) &&
        (!color || p.col.some((c) => c.toLowerCase() === color.toLowerCase())) &&
        (!onlyNew || p.nw) &&
        matches(p, tokens),
    );
  }, [products, dq, family, color, onlyNew]);

  const shown = results.slice(0, limit);
  const filtered = !!(q || family || color || onlyNew);
  const fullHref = `/produtos${q ? `?q=${encodeURIComponent(q)}` : ''}${onlyNew ? `${q ? '&' : '?'}novidades=1` : ''}`;

  const reset = () => {
    setQ('');
    setFamily(null);
    setColor(null);
    setOnlyNew(false);
    setLimit(PAGE);
  };

  const add = (p: MiniProduct) => {
    addToQuote({ slug: p.s, name: p.n, code: p.c, category: p.cn, url: productHref(p), image: p.img, color: color ?? null });
    setAdded(p.s);
    window.setTimeout(() => setAdded((cur) => (cur === p.s ? null : cur)), 2200);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="explorer">
        <form
          className="explorer__bar"
          action="/produtos"
          method="get"
          role="search"
          onSubmit={(e) => {
            // com JS, a busca acontece na própria página
            e.preventDefault();
          }}
        >
          <label htmlFor="exp-q" className="visually-hidden">
            Buscar produtos por nome, código ou cor
          </label>
          <Search className="explorer__icon" size={20} aria-hidden="true" />
          <input
            id="exp-q"
            name="q"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Busque por nome, código ou cor — ex.: roldana, SU102, preto fosco"
            autoComplete="off"
            maxLength={80}
          />
          <span className="explorer__total mono" aria-live="polite">
            {results.length} {results.length === 1 ? 'item' : 'itens'}
          </span>
        </form>

        <div className="explorer__filters" role="group" aria-label="Filtros">
          <span className="explorer__label mono">
            <SlidersHorizontal size={14} aria-hidden="true" /> Linha
          </span>
          <div className="explorer__chips">
            <button type="button" className="chip" aria-pressed={!family} onClick={() => (setFamily(null), setLimit(PAGE))}>
              Todas
            </button>
            {families.map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={family === f} onClick={() => (setFamily(family === f ? null : f), setLimit(PAGE))}>
                {f}
              </button>
            ))}
          </div>
          <span className="explorer__label mono">Acabamento</span>
          <div className="explorer__chips">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                className="chip chip--swatch"
                aria-pressed={color === c}
                onClick={() => (setColor(color === c ? null : c), setLimit(PAGE))}
              >
                <span className="swatch" style={{ ['--sw' as string]: swatch(c) }} aria-hidden="true" />
                {c}
              </button>
            ))}
            <button type="button" className="chip chip--new" aria-pressed={onlyNew} onClick={() => (setOnlyNew(!onlyNew), setLimit(PAGE))}>
              Novidades
            </button>
            {filtered && (
              <button type="button" className="chip chip--clear" onClick={reset}>
                <X size={14} aria-hidden="true" /> Limpar
              </button>
            )}
          </div>
        </div>

        {results.length === 0 ? (
          <div className="explorer__empty">
            <p>Nenhum produto encontrado com esses filtros.</p>
            <p className="muted">Tente outro termo ou fale com a gente: temos itens além do catálogo.</p>
            <div className="explorer__empty-actions">
              <button type="button" className="btn btn--sm btn--ghost" onClick={reset}>
                Limpar filtros
              </button>
              <a className="btn btn--sm" href={`/contato?assunto=disponibilidade${q ? `&mensagem=${encodeURIComponent(`Procuro: ${q}`)}` : ''}`}>
                Consultar disponibilidade
              </a>
            </div>
          </div>
        ) : (
          <motion.ul layout className="explorer__grid" role="list">
            <AnimatePresence initial={false} mode="popLayout">
              {shown.map((p) => (
                <motion.li
                  key={p.s}
                  layout
                  initial={{ opacity: 0, x: 36 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -28 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="spec"
                >
                  <a className="spec__link" href={productHref(p)}>
                    <span className="spec__plate">
                      {p.img ? <img src={p.img} alt="" width="400" height="300" loading="lazy" decoding="async" /> : <span className="spec__noimg mono">sem imagem</span>}
                      {p.nw && <span className="spec__new mono">Novo</span>}
                    </span>
                    <span className="spec__meta mono">
                      <span>{p.cn}</span>
                      {p.c && <span>{p.c}</span>}
                    </span>
                    <span className="spec__name">{p.n}</span>
                  </a>
                  <div className="spec__foot">
                    <span className="spec__swatches" aria-label={p.col.length ? `Acabamentos: ${p.col.join(', ')}` : undefined}>
                      {p.col.slice(0, 5).map((c) => (
                        <span key={c} className="swatch" style={{ ['--sw' as string]: swatch(c) }} title={c} />
                      ))}
                      {p.col.length > 5 && <span className="mono spec__more">+{p.col.length - 5}</span>}
                    </span>
                    <button type="button" className="spec__add" onClick={() => add(p)} aria-label={`Adicionar ${p.n} ao orçamento`}>
                      {added === p.s ? <Check size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                      <span>{added === p.s ? 'Adicionado' : 'Orçamento'}</span>
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}

        <div className="explorer__more">
          {results.length > limit && (
            <button type="button" className="btn btn--ghost" onClick={() => setLimit(limit + PAGE)}>
              Mostrar mais {Math.min(PAGE, results.length - limit)}
            </button>
          )}
          <a className="link-arrow" href={fullHref}>
            Abrir catálogo completo <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <p className="visually-hidden" aria-live="polite">
          {added ? 'Produto adicionado à lista de orçamento.' : ''}
        </p>
      </div>
    </MotionConfig>
  );
}
