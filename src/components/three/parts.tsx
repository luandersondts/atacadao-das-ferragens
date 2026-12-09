/** Peças reutilizáveis das cenas 3D. Medidas em metros. */
import { forwardRef, useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { profileGeometry, profileSize, rollerWheelGeometry, PROFILES } from './geometry';
import { aluminum, glass, nylon, rubber, stainless, type Finish } from './materials';

type GroupProps = ThreeElements['group'];

/** Perfil extrudado. Por padrão o comprimento corre no eixo Z; use `along` para alinhar. */
export const Profile = forwardRef<THREE.Group, GroupProps & { name: keyof typeof PROFILES; length: number; finish?: Finish; along?: 'x' | 'y' | 'z' }>(
  function Profile({ name, length, finish = 'natural', along = 'z', ...props }, ref) {
    const geo = useMemo(() => profileGeometry(name, length), [name, length]);
    const rot: [number, number, number] = along === 'x' ? [0, Math.PI / 2, 0] : along === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    return (
      <group ref={ref} {...props}>
        <mesh geometry={geo} material={aluminum(finish)} rotation={rot} castShadow receiveShadow />
      </group>
    );
  },
);

export function GlassPane({ w, h, t = 0.008, tint, ...props }: GroupProps & { w: number; h: number; t?: number; tint?: string }) {
  return (
    <group {...props}>
      <mesh material={glass(tint)} renderOrder={2}>
        <boxGeometry args={[w, h, t]} />
      </mesh>
    </group>
  );
}

/**
 * Folha de correr: vidro temperado envolvido pelos perfis de folha.
 * Origem no centro da folha.
 */
export const Sash = forwardRef<THREE.Group, GroupProps & { w: number; h: number; finish?: Finish }>(function Sash({ w, h, finish = 'natural', ...props }, ref) {
  const { w: pw, h: ph } = profileSize('folha');
  const inset = ph * 0.55; // o vidro entra no canal do perfil
  return (
    <group ref={ref} {...props}>
      <GlassPane w={w - 2 * ph + 2 * inset} h={h - 2 * ph + 2 * inset} />
      {/* travessas (o perfil abre para dentro, abraçando o vidro) */}
      <Profile name="folha" length={w} finish={finish} along="x" position={[0, h / 2 - ph / 2, 0]} rotation={[0, 0, Math.PI]} />
      <Profile name="folha" length={w} finish={finish} along="x" position={[0, -h / 2 + ph / 2, 0]} />
      {/* montantes da folha */}
      <Profile name="folha" length={h - 2 * ph} finish={finish} along="y" position={[-w / 2 + ph / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Profile name="folha" length={h - 2 * ph} finish={finish} along="y" position={[w / 2 - ph / 2, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
      {/* escova de vedação (borracha) nas laterais */}
      <mesh material={rubber()} position={[w / 2 + 0.002, 0, 0]}>
        <boxGeometry args={[0.004, h - 2 * ph, pw * 0.5]} />
      </mesh>
    </group>
  );
});

/** Roldana: caixa em alumínio, eixo inox e roda de nylon com canal em "V". */
export const Roller = forwardRef<THREE.Group, GroupProps & { spin?: number }>(function Roller({ spin = 0, ...props }, ref) {
  const wheel = useMemo(() => rollerWheelGeometry(), []);
  return (
    <group ref={ref} {...props}>
      <RoundedBox args={[0.074, 0.03, 0.02]} radius={0.003} smoothness={3} position={[0, 0.016, 0]} material={aluminum('natural')} castShadow />
      <mesh position={[0, -0.003, 0]} rotation={[0, 0, spin]} geometry={wheel} material={nylon()} castShadow />
      <mesh position={[0, -0.003, 0]} rotation={[Math.PI / 2, 0, 0]} material={stainless()}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.0125, 24]} />
      </mesh>
      {/* parafuso de regulagem */}
      <mesh position={[0.026, 0.02, 0.0101]} rotation={[Math.PI / 2, 0, 0]} material={stainless()}>
        <cylinderGeometry args={[0.0035, 0.0035, 0.002, 20]} />
      </mesh>
    </group>
  );
});

/** Puxador tubular "H" em inox, dupla face, com hastes de fixação. */
export const TubeHandle = forwardRef<THREE.Group, GroupProps & { length?: number; spacing?: number }>(function TubeHandle(
  { length = 0.6, spacing = 0.4, ...props },
  ref,
) {
  const r = 0.0125;
  const off = 0.048; // afastamento do vidro
  return (
    <group ref={ref} {...props}>
      {[1, -1].map((side) => (
        <group key={side} position={[0, 0, side * off]}>
          <mesh material={stainless()} castShadow>
            <cylinderGeometry args={[r, r, length, 40]} />
          </mesh>
          {[length / 2, -length / 2].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={stainless()} scale={[1, 0.45, 1]}>
              <sphereGeometry args={[r, 32, 16]} />
            </mesh>
          ))}
        </group>
      ))}
      {[spacing / 2, -spacing / 2].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={stainless()}>
          <cylinderGeometry args={[0.009, 0.009, off * 2, 28]} />
        </mesh>
      ))}
    </group>
  );
});

/** Fecho de janela (concha + alavanca). */
export const Lock = forwardRef<THREE.Group, GroupProps & { finish?: Finish }>(function Lock({ finish = 'preto', ...props }, ref) {
  return (
    <group ref={ref} {...props}>
      <RoundedBox args={[0.026, 0.09, 0.016]} radius={0.004} smoothness={3} material={aluminum(finish)} castShadow />
      <group position={[0, 0.02, 0.012]} rotation={[0, 0, -0.35]}>
        <RoundedBox args={[0.012, 0.06, 0.01]} radius={0.004} smoothness={3} position={[0, 0.022, 0]} material={aluminum(finish)} castShadow />
      </group>
    </group>
  );
});
