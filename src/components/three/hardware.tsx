/**
 * Ferragens modeladas em código com as proporções dos itens do catálogo.
 * Medidas em metros.
 */
import { forwardRef, useMemo, type ReactNode } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { blackNylon, brushedSteel, chrome } from './materials';

type GroupProps = ThreeElements['group'];

/** Parafuso de cabeça escareada com fenda Phillips (visto de frente). */
export function ScrewHead({ r = 0.0042, ...props }: GroupProps & { r?: number }) {
  return (
    <group {...props}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={chrome()}>
        <cylinderGeometry args={[r, r * 0.92, r * 0.5, 24]} />
      </mesh>
      {[0, Math.PI / 2].map((a) => (
        <mesh key={a} position={[0, 0, r * 0.26]} rotation={[0, 0, a]} material={blackNylon()}>
          <boxGeometry args={[r * 1.2, r * 0.22, r * 0.12]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Dobradiça de vidro (tipo 1131 vidro/vidro, latão cromado):
 * duas placas de fixação, cada uma prendendo um vidro, unidas por um eixo (pino) vertical.
 * `open` gira a placa móvel (rad). Origem no eixo.
 */
export const GlassHinge = forwardRef<THREE.Group, GroupProps & { open?: number; glass?: number; leafRef?: React.Ref<THREE.Group>; fixedChildren?: ReactNode; leafChildren?: ReactNode }>(function GlassHinge(
  { open = 0, glass = 0.01, leafRef, fixedChildren, leafChildren, ...props },
  ref,
) {
  const w = 0.048; // largura da placa
  const h = 0.055; // altura
  const t = 0.0055; // espessura de cada placa
  const gap = glass; // vão para o vidro
  const plate = (x: number) => (
    <group position={[x, 0, 0]}>
      {[1, -1].map((s) => (
        <RoundedBox key={s} args={[w, h, t]} radius={0.0022} smoothness={4} position={[0, 0, s * (gap / 2 + t / 2)]} material={chrome()} castShadow />
      ))}
      <ScrewHead position={[x > 0 ? 0.008 : -0.008, 0.012, gap / 2 + t + 0.0004]} />
      <ScrewHead position={[x > 0 ? 0.008 : -0.008, -0.012, gap / 2 + t + 0.0004]} />
    </group>
  );
  return (
    <group ref={ref} {...props}>
      {/* eixo / articulação */}
      <mesh material={chrome()} castShadow>
        <cylinderGeometry args={[0.0085, 0.0085, h + 0.006, 32]} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, s * (h / 2 + 0.004), 0]} material={chrome()}>
          <sphereGeometry args={[0.0085, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      ))}
      {/* placa fixa à esquerda do eixo */}
      {plate(-w / 2 - 0.006)}
      {fixedChildren}
      {/* placa móvel */}
      <group ref={leafRef} rotation={[0, open, 0]}>
        {plate(w / 2 + 0.006)}
        {leafChildren}
      </group>
    </group>
  );
});

/** Puxador barra chata em inox 304 (10×40 mm), com dois pés de fixação. Comprimento no eixo Y. */
export const FlatBarHandle = forwardRef<THREE.Group, GroupProps & { length?: number; spacing?: number }>(function FlatBarHandle(
  { length = 0.6, spacing = 0.4, ...props },
  ref,
) {
  const standoff = 0.045;
  return (
    <group ref={ref} {...props}>
      <RoundedBox args={[0.04, length, 0.01]} radius={0.0035} smoothness={4} position={[0, 0, standoff]} material={brushedSteel()} castShadow />
      {[spacing / 2, -spacing / 2].map((y) => (
        <group key={y}>
          <mesh position={[0, y, standoff / 2]} rotation={[Math.PI / 2, 0, 0]} material={brushedSteel()} castShadow>
            <cylinderGeometry args={[0.0095, 0.0095, standoff, 28]} />
          </mesh>
          <mesh position={[0, y, 0.002]} rotation={[Math.PI / 2, 0, 0]} material={chrome()}>
            <cylinderGeometry args={[0.016, 0.016, 0.004, 32]} />
          </mesh>
        </group>
      ))}
    </group>
  );
});

let edgeMat: THREE.MeshPhysicalMaterial | null = null;
/** Borda lapidada do vidro: o verde característico do vidro comum visto pela espessura. */
function glassEdge(): THREE.MeshPhysicalMaterial {
  edgeMat ??= new THREE.MeshPhysicalMaterial({
    color: '#9fdcb8',
    metalness: 0,
    roughness: 0.12,
    transmission: 0.55,
    thickness: 0.02,
    ior: 1.52,
    attenuationColor: new THREE.Color('#2f8f5d'),
    attenuationDistance: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.1,
  });
  return edgeMat;
}

/** Chapa de vidro temperado com borda lapidada. */
export function GlassSheet({ w, h, t = 0.008, material, edges = true, ...props }: GroupProps & { w: number; h: number; t?: number; material: THREE.Material; edges?: boolean }) {
  const e = t * 1.04;
  return (
    <group {...props}>
      <RoundedBox args={[w, h, t]} radius={Math.min(0.0025, t / 2.2)} smoothness={3} material={material} renderOrder={2} />
      {edges && (
        <>
          {[h / 2 - e / 2, -h / 2 + e / 2].map((y) => (
            <mesh key={`h${y}`} position={[0, y, 0]} material={glassEdge()} renderOrder={3}>
              <boxGeometry args={[w * 1.001, e, e]} />
            </mesh>
          ))}
          {[w / 2 - e / 2, -w / 2 + e / 2].map((x) => (
            <mesh key={`v${x}`} position={[x, 0, 0]} material={glassEdge()} renderOrder={3}>
              <boxGeometry args={[e, h - 2 * e, e]} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

/** Parafuso auto-atarraxante cabeça chata (corpo com filetes). */
export function Screw() {
  const threads = useMemo(() => Array.from({ length: 9 }, (_, i) => -0.006 - i * 0.0042), []);
  return (
    <group>
      <ScrewHead r={0.0045} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0012, 0]} />
      <mesh position={[0, -0.022, 0]} material={chrome()} castShadow>
        <cylinderGeometry args={[0.0018, 0.0012, 0.042, 16]} />
      </mesh>
      {threads.map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={chrome()}>
          <torusGeometry args={[0.0019, 0.0006, 6, 20]} />
        </mesh>
      ))}
    </group>
  );
}

