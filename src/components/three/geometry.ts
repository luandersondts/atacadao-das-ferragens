/**
 * Geometria dos produtos modelada em código.
 * Os perfis são desenhados como cortes técnicos em milímetros e extrudados no comprimento da peça.
 * Unidade da cena: 1 = 1 metro.
 */
import * as THREE from 'three';

const MM = 0.001;

export { PROFILES } from './profiles';
import { PROFILES, type Pt } from './profiles';
export type { Pt };

/** Polígono com cantos arredondados (raio em mm), como em uma peça extrudada real. */
function roundedShape(pts: Pt[], r: number): THREE.Shape {
  const s = new THREE.Shape();
  const n = pts.length;
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  for (let i = 0; i < n; i++) {
    const prev = v[(i - 1 + n) % n];
    const cur = v[i];
    const next = v[(i + 1) % n];
    const a = cur.clone().sub(prev);
    const b = next.clone().sub(cur);
    const ra = Math.min(r, a.length() / 2.2);
    const rb = Math.min(r, b.length() / 2.2);
    const p1 = cur.clone().sub(a.normalize().multiplyScalar(ra));
    const p2 = cur.clone().add(b.normalize().multiplyScalar(rb));
    if (i === 0) s.moveTo(p1.x, p1.y);
    else s.lineTo(p1.x, p1.y);
    s.quadraticCurveTo(cur.x, cur.y, p2.x, p2.y);
  }
  s.closePath();
  return s;
}

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * Extruda um perfil ao longo do eixo Z, centrado na origem.
 * @param length comprimento em metros
 */
export function profileGeometry(name: keyof typeof PROFILES, length: number, radius = 0.7): THREE.BufferGeometry {
  const key = `${name}:${length}:${radius}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const pts = PROFILES[name];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const shape = roundedShape(pts.map(([x, y]) => [x - cx, y - cy] as Pt), radius);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: length / MM,
    bevelEnabled: true,
    bevelThickness: 0.5,
    bevelSize: 0.35,
    bevelSegments: 2,
    curveSegments: 4,
  });
  g.scale(MM, MM, MM);
  // UVs em metros (o gerador padrão usa as coordenadas do corte, em mm)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * MM, uv.getY(i) * MM);
  uv.needsUpdate = true;
  g.translate(0, 0, -length / 2);
  g.computeVertexNormals();
  cache.set(key, g);
  return g;
}

/** Medidas do corte (m), úteis para encaixar peças. */
export function profileSize(name: keyof typeof PROFILES): { w: number; h: number } {
  const pts = PROFILES[name];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { w: (Math.max(...xs) - Math.min(...xs)) * MM, h: (Math.max(...ys) - Math.min(...ys)) * MM };
}

/** Roda da roldana: perfil em "V" girado (torno). */
export function rollerWheelGeometry(): THREE.BufferGeometry {
  const key = 'roller-wheel';
  const hit = cache.get(key);
  if (hit) return hit;
  // meia seção (raio, altura) em mm: cubo do rolamento → face → canal em V
  const p = [
    [3.5, -5.2], [9, -5.2], [10, -4.6], [15.4, -4.6], [16, -4], [16, -1.2], [14.2, 0], [16, 1.2],
    [16, 4], [15.4, 4.6], [10, 4.6], [9, 5.2], [3.5, 5.2],
  ].map(([r, y]) => new THREE.Vector2(r * MM, y * MM));
  const g = new THREE.LatheGeometry(p, 48);
  g.rotateX(Math.PI / 2);
  cache.set(key, g);
  return g;
}
