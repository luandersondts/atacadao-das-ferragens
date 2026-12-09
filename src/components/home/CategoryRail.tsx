/**
 * Linhas de produtos como folhas de vidro correndo num trilho: a folha ativa "abre" e revela o produto.
 * Acessível por teclado (setas, Home/End) e por leitor de tela (botões com aria-expanded).
 */
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

export interface RailFamily {
  family: string;
  image: string | null;
  total: number;
  categories: { slug: string; name: string; count: number }[];
}

export default function CategoryRail({ families }: { families: RailFamily[] }) {
  const [active, setActiveRaw] = useState(0);
  // direção da última troca (1 = avançou, -1 = voltou): a nova folha corre no trilho a partir desse lado
  const dir = useRef(1);
  const setActive = (i: number) =>
    setActiveRaw((prev) => {
      if (i !== prev) dir.current = i > prev ? 1 : -1;
      return i;
    });
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const hoverTimer = useRef<number>(0);

  const onKey = (e: KeyboardEvent, i: number) => {
    const n = families.length;
    const map: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 };
    if (!(e.key in map)) return;
    e.preventDefault();
    const next = (map[e.key] + n) % n;
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 170, damping: 26, mass: 0.9 }}>
      <div className="rail">
        <span className="rail__track rail__track--top" aria-hidden="true" />
        <ul className="rail__list" role="list">
          {families.map((f, i) => {
            const open = i === active;
            const panelId = `${id}-p${i}`;
            return (
              <motion.li
                key={f.family}
                layout
                className="rail__leaf"
                data-open={open || undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse') return;
                  window.clearTimeout(hoverTimer.current);
                  hoverTimer.current = window.setTimeout(() => setActive(i), 140);
                }}
                onPointerLeave={() => window.clearTimeout(hoverTimer.current)}
              >
                <button
                  ref={(el) => {
                    buttons.current[i] = el;
                  }}
                  type="button"
                  className="rail__tab"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => onKey(e, i)}
                >
                  <span className="rail__num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="rail__name">{f.family}</span>
                  <span className="rail__count">{f.total}</span>
                </button>

                <div id={panelId} className="rail__panel" hidden={!open}>
                  <motion.div
                    className="rail__content"
                    initial={{ opacity: 0, x: 56 * dir.current }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.55, ease: [0.62, 0, 0.18, 1], delay: 0.06 }}
                  >
                    <figure className="rail__plate">
                      {f.image && <img src={f.image} alt="" width="800" height="600" loading="lazy" decoding="async" />}
                      <span className="rail__pane" aria-hidden="true" style={{ ['--dir' as string]: dir.current }} />
                      <figcaption className="mono">
                        {String(i + 1).padStart(2, '0')} — {f.total} {f.total === 1 ? 'produto' : 'produtos'}
                      </figcaption>
                    </figure>
                    <div className="rail__info">
                      <h3>{f.family}</h3>
                      <ul role="list" className="rail__cats">
                        {f.categories.map((c) => (
                          <li key={c.slug}>
                            <a href={`/produtos/${c.slug}`}>
                              <span>{c.name}</span>
                              <span className="mono">{c.count}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                      <a className="btn btn--light btn--sm rail__cta" href={`/produtos/${f.categories[0].slug}`}>
                        Ver linha completa <ArrowUpRight size={18} aria-hidden="true" />
                      </a>
                    </div>
                  </motion.div>
                </div>
              </motion.li>
            );
          })}
        </ul>
        <span className="rail__track rail__track--bottom" aria-hidden="true" />
      </div>
    </MotionConfig>
  );
}
