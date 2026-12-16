/**
 * Categorias em formato editorial: cada painel tem um produto protagonista em 3D
 * (um único canvas para todos; ver three/CategoryScenes) e tipografia de impacto.
 * Sem WebGL, com economia de dados ou antes de a cena carregar, mostra fotos reais dos produtos.
 * O painel inteiro é um link para o catálogo correspondente.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { CatKey, ShowQuality } from '../three/CategoryScenes';

const CategoryScenes = lazy(() => import('../three/CategoryScenes'));

export interface ShowcaseCategory {
  key: CatKey;
  title: string;
  text: string;
  href: string;
  count: number;
  image: string;
  subs: { name: string; href: string; count: number }[];
}

function webglOk(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function pickQuality(): ShowQuality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = matchMedia('(max-width: 760px)').matches;
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return small || weak ? 'low' : 'high';
}

const KEYS: CatKey[] = ['vidros', 'aluminios', 'ferragens', 'puxadores', 'roldanas', 'acessorios'];

export default function CategoryShowcase({ categories }: { categories: ShowcaseCategory[] }) {
  const root = useRef<HTMLDivElement>(null);
  const hover = useRef<Record<CatKey, number>>({ vidros: 0, aluminios: 0, ferragens: 0, puxadores: 0, roldanas: 0, acessorios: 0 });
  // avisa o canvas (que só desenha sob demanda) de que uma interação começou
  const kick = useRef<() => void>(() => {});
  const views = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, { current: null }])) as Record<CatKey, RefObject<HTMLDivElement | null>>, []);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [animate, setAnimate] = useState(true);
  const [quality, setQuality] = useState<ShowQuality>('high');
  const [active, setActive] = useState<CatKey | null>(null);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setAnimate(!reduced);
    if (!conn?.saveData && webglOk()) {
      setQuality(pickQuality());
      setEnabled(true);
    }
    const el = root.current;
    if (!el) return;
    // só desenha enquanto a seção está na tela
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: '15% 0px' });
    io.observe(el);
    // telas de toque: o painel "ganha vida" quando está bem visível
    let touchIo: IntersectionObserver | undefined;
    if (matchMedia('(hover: none)').matches) {
      touchIo = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            const k = (e.target as HTMLElement).dataset.cat as CatKey;
            hover.current[k] = e.intersectionRatio >= 0.6 ? 1 : 0;
          }
          kick.current();
        },
        { threshold: [0, 0.6, 1] },
      );
      el.querySelectorAll('[data-cat]').forEach((n) => touchIo!.observe(n));
    }
    return () => {
      io.disconnect();
      touchIo?.disconnect();
    };
  }, []);

  const set = (k: CatKey, on: boolean) => {
    hover.current[k] = on ? 1 : 0;
    kick.current();
    setActive((cur) => (on ? k : cur === k ? null : cur));
  };

  return (
    <div ref={root} className="cats" data-3d={(enabled && ready) || undefined}>
      <div className="cats__grid">
        {categories.map((c, i) => (
          <article
            key={c.key}
            className={`cat cat--${c.key}`}
            data-cat={c.key}
            data-active={active === c.key || undefined}
            onPointerEnter={(e) => e.pointerType === 'mouse' && set(c.key, true)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && set(c.key, false)}
            onFocus={() => set(c.key, true)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && set(c.key, false)}
          >
            <div
              className="cat__view"
              aria-hidden="true"
              ref={(el) => {
                views[c.key].current = el;
              }}
            >
              <img className="cat__img" src={c.image} alt="" width="800" height="600" loading="lazy" decoding="async" />
            </div>
            <div className="cat__copy">
              <p className="cat__idx mono">
                {String(i + 1).padStart(2, '0')}
                <span> / {String(categories.length).padStart(2, '0')}</span>
              </p>
              <h3 className="cat__title">
                <a className="cat__link" href={c.href}>
                  {c.title}
                </a>
              </h3>
              <p className="cat__text">{c.text}</p>
              <div className="cat__foot">
                <span className="cat__count mono">
                  {c.count} {c.count === 1 ? 'item' : 'itens'}
                </span>
                {c.subs.length > 1 && (
                  <ul className="cat__subs" role="list" aria-label={`Linhas de ${c.title.toLowerCase()}`}>
                    {c.subs.map((s) => (
                      <li key={s.href}>
                        <a href={s.href}>{s.name}</a>
                      </li>
                    ))}
                  </ul>
                )}
                <span className="cat__cta" aria-hidden="true">
                  Ver catálogo <ArrowUpRight size={18} />
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {enabled && (
        <div className="cats__gl" data-on={onScreen || undefined} aria-hidden="true">
          <Suspense fallback={null}>
            <CategoryScenes targets={views} hover={hover} kick={kick} quality={quality} animate={animate} active={onScreen} onReady={() => setReady(true)} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
