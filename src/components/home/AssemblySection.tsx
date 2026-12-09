/**
 * Seção "Montagem": a rolagem conduz a montagem de uma porta camarão em 3D (GSAP ScrollTrigger + Lenis).
 * A rolagem nunca é bloqueada: a cena acompanha o avanço e o retorno, e há um atalho para pular.
 * Celulares e aparelhos modestos recebem a versão leve; com "reduzir movimento" ou sem WebGL,
 * a porta aparece montada, com todas as etapas e componentes listados.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { ASSEMBLY_STEPS, PARTS, partsOfStep } from '../three/assembly-steps';

const AssemblyScene = lazy(() => import('../three/AssemblyScene'));

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function lowEnd() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return matchMedia('(max-width: 899px)').matches || (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4 || !!nav.connection?.saveData;
}

export default function AssemblySection({ nextId = 'catalogo' }: { nextId?: string }) {
  const section = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<'pending' | 'scroll' | 'static'>('pending');
  const [quality, setQuality] = useState<'high' | 'low'>('high');
  const [onScreen, setOnScreen] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ok = webglOk();
    setWebgl(ok);
    setQuality(lowEnd() ? 'low' : 'high');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !ok) {
      progress.current = 0.8; // montada e fechada
      setActive(ASSEMBLY_STEPS.length - 2);
      setMode('static');
      return;
    }
    setMode('scroll');

    let cleanup = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }, { withLenis }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('../../lib/smooth')]);
      if (cancelled || !section.current) return;
      gsap.registerPlugin(ScrollTrigger);
      withLenis((l) => l.on('scroll', ScrollTrigger.update));
      const mm = gsap.matchMedia();
      mm.add({ desktop: '(min-width: 900px)', mobile: '(max-width: 899px)' }, (ctx) => {
        const st = ScrollTrigger.create({
          trigger: section.current,
          pin: section.current!.querySelector('[data-pin]'),
          start: 'top top',
          end: ctx.conditions?.desktop ? '+=420%' : '+=300%',
          scrub: true,
          onUpdate: (self) => {
            progress.current = self.progress;
            const idx = ASSEMBLY_STEPS.findIndex((s) => self.progress >= s.at && self.progress < s.until);
            setActive(idx < 0 ? ASSEMBLY_STEPS.length - 1 : idx);
            if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
            section.current?.style.setProperty('--asm-p', `${(self.progress * 100).toFixed(1)}%`);
          },
        });
        return () => st.kill();
      });
      const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: '200px' });
      io.observe(section.current);
      cleanup = () => {
        mm.revert();
        io.disconnect();
      };
    })();
    return () => {
      cancelled = true;
      cleanup();
      document.body.style.cursor = '';
    };
  }, []);

  const step = ASSEMBLY_STEPS[active];
  const isStatic = mode === 'static';

  return (
    <div ref={section} className="assembly" data-mode={mode} data-quality={quality}>
      <div className="assembly__pin" data-pin>
        <div className="assembly__stage" aria-hidden="true">
          {webgl && mode !== 'pending' && (
            <Suspense
              fallback={
                <span className="af-loader stage-loader">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              }
            >
              <AssemblyScene progress={progress} step={active} showAll={isStatic} quality={quality} active={!isStatic && onScreen} />
            </Suspense>
          )}
          {!webgl && <img src="/catalogo/max-system-4-folhas-3000-x-4000.webp" alt="" width="800" height="600" loading="lazy" />}
        </div>

        <div className="container assembly__ui">
          <header className="assembly__head">
            <p className="eyebrow">Montagem · Porta camarão 4 folhas</p>
            <h2 id="montagem-title">Como cada peça se complementa.</h2>
          </header>

          {!isStatic && (
            <div className="assembly__now" aria-live="polite">
              <p className="assembly__idx mono">
                {active === 0 ? 'Início' : `Etapa ${active}`} <span>/ {ASSEMBLY_STEPS.length - 1}</span>
              </p>
              <p className="assembly__step">{step.title}</p>
              <p className="assembly__text">{step.text}</p>
              {partsOfStep(active).length > 0 && (
                <span className="assembly__parts">
                  {partsOfStep(active).map((k) => (
                    <a key={k} href={PARTS[k].href}>
                      {PARTS[k].label} <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  ))}
                </span>
              )}
              <span className="assembly__bar" aria-hidden="true">
                <span ref={bar} />
              </span>
            </div>
          )}

          <ol className="assembly__list" data-static={isStatic || undefined}>
            {ASSEMBLY_STEPS.map((s, i) => {
              const parts = partsOfStep(i);
              return (
                <li key={s.title} data-active={i === active || undefined} data-done={i < active || undefined}>
                  <span className="mono">{i === 0 ? '00' : String(i).padStart(2, '0')}</span>
                  <span>
                    <strong>{s.title}</strong>
                    <span className="assembly__desc">{s.text}</span>
                    {parts.length > 0 && (
                      <span className="assembly__parts">
                        {parts.map((k) => (
                          <a key={k} href={PARTS[k].href}>
                            {PARTS[k].label} <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        ))}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          {!isStatic && (
            <a className="assembly__skip mono" href={`#${nextId}`}>
              Pular montagem <ArrowDown size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
