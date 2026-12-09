/**
 * Carrega a cena 3D do hero somente quando faz sentido:
 * WebGL disponível, sem economia de dados. Com "reduzir movimento", a cena fica estática.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const HeroScene = lazy(() => import('../three/HeroScene'));

/** Qualidade da cena: celulares e aparelhos modestos recebem a versão leve (sem sombras e reflexos dinâmicos). */
function pickQuality(): 'high' | 'low' {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = matchMedia('(max-width: 760px)').matches;
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return small || weak ? 'low' : 'high';
}

function webglOk(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function HeroStage() {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [quality, setQuality] = useState<'high' | 'low'>('high');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || !webglOk()) return;
    setReduced(matchMedia('(prefers-reduced-motion: reduce)').matches);
    setQuality(pickQuality());
    setEnabled(true);
    // pausa a renderização quando o hero sai da tela
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px' });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="hero-stage" data-ready={ready || undefined} aria-hidden="true">
      {enabled && !ready && (
        <span className="af-loader stage-loader">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      {enabled && (
        <Suspense fallback={null}>
          <HeroScene animate={!reduced && visible} quality={quality} onReady={() => setReady(true)} />
        </Suspense>
      )}
    </div>
  );
}
