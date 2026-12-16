/** Rolagem suave (Lenis) compartilhada entre o script do site e as ilhas React. */
import Lenis from 'lenis';

let lenis: Lenis | null = null;
const listeners = new Set<(l: Lenis) => void>();

export function prefersReducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function startSmoothScroll(): Lenis | null {
  if (lenis || prefersReducedMotion()) return lenis;
  // lerp mais alto = rolagem que responde mais rápido à roda (a versão anterior, com 1,1 s de inércia, parecia pesada)
  lenis = new Lenis({ lerp: 0.14, smoothWheel: true });
  const raf = (t: number) => {
    lenis?.raf(t);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
  // âncoras internas passam pelo Lenis (respeitando o cabeçalho fixo)
  document.addEventListener('click', (e) => {
    const a = (e.target as Element)?.closest?.('a[href^="#"], a[href^="/#"]');
    if (!a || !lenis) return;
    const href = a.getAttribute('href')!;
    if (href.startsWith('/#') && location.pathname !== '/') return;
    const id = href.slice(href.indexOf('#') + 1);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: -72 });
    history.replaceState(null, '', `#${id}`);
  });
  listeners.forEach((cb) => cb(lenis!));
  return lenis;
}

/** Executa cb assim que o Lenis estiver ativo (ou nunca, com movimento reduzido). */
export function withLenis(cb: (l: Lenis) => void) {
  if (lenis) cb(lenis);
  else listeners.add(cb);
}

export function getLenis() {
  return lenis;
}
