/**
 * Ajuste automático de resolução: se o aparelho não sustenta ~45 quadros/s,
 * a densidade de pixels do canvas desce em degraus (até 1×) e não volta a subir.
 * Mede só quadros seguidos (com frameloop sob demanda, as pausas não contam como lentidão).
 */
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

const SLOW_MS = 22; // ~45 fps
const WINDOW = 45; // quadros seguidos por avaliação

export default function AdaptiveDpr({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const state = useRef({ dpr: Math.min(max, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1), last: 0, sum: 0, n: 0, slow: 0 });
  useFrame(() => {
    const s = state.current;
    const now = performance.now();
    const dt = now - s.last;
    s.last = now;
    // intervalo longo = pausa (aba oculta, cena parada): recomeça a medição
    if (dt > 120 || s.dpr <= 1) return void ((s.sum = 0), (s.n = 0));
    s.sum += dt;
    if (++s.n < WINDOW) return;
    const avg = s.sum / s.n;
    s.sum = 0;
    s.n = 0;
    // duas janelas lentas seguidas: reduz um degrau
    s.slow = avg > SLOW_MS ? s.slow + 1 : 0;
    if (s.slow >= 2) {
      s.slow = 0;
      s.dpr = Math.max(1, Math.round((s.dpr - 0.25) * 100) / 100);
      setDpr(s.dpr);
    }
  });
  return null;
}
