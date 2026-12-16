/**
 * Montagem de uma porta camarão de 4 folhas, conduzida pela rolagem (0 → 1).
 * Começa em vista explodida; cada peça tem posição montada, deslocamento explodido
 * e uma janela própria de progresso. Na última etapa as folhas se dobram em zigue-zague
 * sobre as dobradiças e as roldanas correm dentro do trilho superior.
 */
import { createContext, forwardRef, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { Backdrop } from './Studio';
import { Profile, Roller } from './parts';
import { GlassSheet, Screw } from './hardware';
import { brushedSteel, chrome, glass, nylon } from './materials';
import { PARTS, partsOfStep, type PartKey } from './assembly-steps';
import AdaptiveDpr from './AdaptiveDpr';

export type AsmQuality = 'high' | 'low';
type V3 = [number, number, number];

/* -------------------------------- medidas -------------------------------- */
const W = 1.6; // vão livre
const H = 2.1; // altura total
const LW = W / 4; // largura de cada folha
const PH = 0.038; // altura do perfil da folha
const RAIL_TOP = 0.034;
const GUIDE = 0.026;
const LH = H - RAIL_TOP - 0.012 - (GUIDE + 0.012); // altura da folha
const YC = GUIDE + 0.012 + LH / 2; // centro da folha
const X0 = -W / 2; // eixo do pivô (face interna do marco esquerdo)
const FOLD_MAX = 1.02; // ângulo final de abertura (rad)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const local = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));
/** interpola uma sequência de quadros-chave com suavização entre eles */
function keys(p: number, k: [number, number][]) {
  if (p <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (p <= k[i][0]) {
      const t = (p - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      const s = t * t * (3 - 2 * t);
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s;
    }
  }
  return k[k.length - 1][1];
}

/* ---------------------------- contexto da cena ---------------------------- */
interface AsmCtx {
  p: { current: number };
  fold: { current: number };
  pick: (k: PartKey) => void;
  hover: (k: PartKey | null) => void;
  glassMat: THREE.Material;
}
const Ctx = createContext<AsmCtx | null>(null);
const useAsm = () => useContext(Ctx)!;

/* --------------------------------- peças --------------------------------- */
interface PartProps {
  k?: PartKey;
  pos: V3;
  rot?: V3;
  /** deslocamento na vista explodida */
  off?: V3;
  offRot?: V3;
  /** janela de progresso em que a peça se encaixa */
  win: [number, number];
  /** giro extra (rad) ao redor do eixo local Y durante o encaixe (parafusos) */
  spin?: number;
  children: ReactNode;
}

function Part({ k, pos, rot = [0, 0, 0], off = [0, 0, 0], offRot = [0, 0, 0], win, spin = 0, children }: PartProps) {
  const g = useRef<THREE.Group>(null!);
  const { p, pick, hover } = useAsm();
  useFrame(() => {
    const e = 1 - local(p.current, win[0], win[1]);
    g.current.position.set(pos[0] + off[0] * e, pos[1] + off[1] * e, pos[2] + off[2] * e);
    g.current.rotation.set(rot[0] + offRot[0] * e, rot[1] + offRot[1] * e, rot[2] + offRot[2] * e);
    if (spin) g.current.rotateY(spin * e);
  });
  const handlers = k
    ? {
        onClick: (ev: ThreeEvent<MouseEvent>) => {
          ev.stopPropagation();
          pick(k);
        },
        onPointerOver: (ev: ThreeEvent<PointerEvent>) => {
          ev.stopPropagation();
          hover(k);
        },
        onPointerOut: () => hover(null),
      }
    : {};
  return (
    <group ref={g} position={pos} rotation={rot} {...handlers}>
      {children}
    </group>
  );
}

/** Indicador técnico: ponto, linha de chamada e etiqueta com link para a categoria. */
function Tag({ k, dir = 'ne', position = [0, 0, 0] }: { k: PartKey; dir?: 'ne' | 'nw' | 'se' | 'sw'; position?: V3 }) {
  const info = PARTS[k];
  return (
    <Html position={position} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <a className={`asm-tag asm-tag--${dir}`} data-tag={k} href={info.href} tabIndex={-1} aria-hidden="true">
        <span className="asm-tag__dot" />
        <span className="asm-tag__line" />
        <span className="asm-tag__box">
          <strong>{info.label}</strong>
          <span>{info.spec}</span>
        </span>
      </a>
    </Html>
  );
}

/** Puxador em arco (300 mm entre furos), alumínio/inox, saindo da face do vidro. */
function ArcHandle() {
  const a = 1.4;
  const R = 0.3 / (2 * Math.sin(a / 2));
  const lift = 0.03; // afastamento do meio do arco em relação à face
  const cz = lift - R; // centro do arco atrás da face
  const endZ = cz + R * Math.cos(a / 2);
  return (
    <group>
      <mesh position={[0, 0, cz]} rotation={[0, -Math.PI / 2, -a / 2]} material={brushedSteel()} castShadow>
        <torusGeometry args={[R, 0.009, 16, 64, a]} />
      </mesh>
      {[0.15, -0.15].map((y) => (
        <mesh key={y} position={[0, y, endZ / 2]} rotation={[Math.PI / 2, 0, 0]} material={brushedSteel()}>
          <cylinderGeometry args={[0.009, 0.011, Math.max(endZ, 0.004), 20]} />
        </mesh>
      ))}
    </group>
  );
}

/** Uma folha: 4 perfis, vidro, metade das dobradiças e (na última) o puxador. Origem na borda esquerda. */
function Leaf({ i }: { i: number }) {
  const g = useRef<THREE.Group>(null!);
  const { p, fold, glassMat } = useAsm();
  const inset = PH * 0.55;
  const gw = LW - 2 * PH + 2 * inset;
  const gh = LH - 2 * PH + 2 * inset;
  const hinges = [LH / 2 - 0.28, -LH / 2 + 0.28];
  const s = i * 0.012; // pequeno escalonamento entre folhas

  useFrame(() => {
    const th = fold.current;
    const spread = (i - 1.5) * 0.34 * (1 - local(p.current, 0.16, 0.3));
    g.current.position.set(X0 + i * LW * Math.cos(th) + spread, YC, i % 2 ? -LW * Math.sin(th) : 0);
    g.current.rotation.y = i % 2 ? -th : th;
  });

  return (
    <group ref={g}>
      {/* perfis da folha */}
      <Part k="perfis-sup" pos={[LW / 2, LH / 2 - PH / 2, 0]} rot={[0, 0, Math.PI]} off={[0, 0.5, 0.05]} win={[0.14 + s, 0.28 + s]}>
        <Profile name="folha" length={LW} along="x" />
        {i === 1 && <Tag k="perfis-sup" dir="ne" position={[0.1, 0, 0]} />}
      </Part>
      <Part k="perfis-inf" pos={[LW / 2, -LH / 2 + PH / 2, 0]} off={[0, -0.5, 0.05]} win={[0.14 + s, 0.28 + s]}>
        <Profile name="folha" length={LW} along="x" />
        {i === 2 && <Tag k="perfis-inf" dir="se" position={[0.05, 0, 0]} />}
      </Part>
      <Part k="perfis-lat" pos={[PH / 2, 0, 0]} rot={[0, Math.PI / 2, 0]} off={[-0.12, 0, 0]} win={[0.16 + s, 0.3 + s]}>
        <Profile name="folha" length={LH - 2 * PH} along="y" />
      </Part>
      <Part k="perfis-lat" pos={[LW - PH / 2, 0, 0]} rot={[0, -Math.PI / 2, 0]} off={[0.12, 0, 0]} win={[0.16 + s, 0.3 + s]}>
        <Profile name="folha" length={LH - 2 * PH} along="y" />
      </Part>

      {/* vidro: chega pela frente e desliza para dentro do canal */}
      <Part k="vidros" pos={[LW / 2, 0, 0]} off={[0, 0.32, 0.8]} offRot={[0, -0.25, 0]} win={[0.32 + i * 0.03, 0.43 + i * 0.03]}>
        <GlassSheet w={gw} h={gh} t={0.008} material={glassMat} />
        {i === 1 && <Tag k="vidros" dir="nw" position={[0, 0.35, 0]} />}
      </Part>

      {/* dobradiças: lado direito desta folha (placa + eixo) */}
      {i < 3 &&
        hinges.map((y, n) => (
          <Part key={`r${y}`} k="dobradicas" pos={[LW, y, 0.0135]} off={[0.06, 0, 0.7]} offRot={[0.6, 0, 0]} win={[0.48 + i * 0.025, 0.57 + i * 0.025]}>
            <mesh material={chrome()} castShadow>
              <cylinderGeometry args={[0.0055, 0.0055, 0.075, 20]} />
            </mesh>
            <RoundedBox args={[0.026, 0.075, 0.0025]} radius={0.001} smoothness={2} position={[-0.014, 0, -0.001]} material={chrome()} />
            {i === 1 && n === 0 && <Tag k="dobradicas" dir="ne" position={[0, 0.03, 0]} />}
          </Part>
        ))}
      {/* dobradiças: lado esquerdo desta folha (contraplaca) */}
      {i > 0 &&
        hinges.map((y) => (
          <Part key={`l${y}`} k="dobradicas" pos={[0, y, 0.0135]} off={[-0.06, 0, 0.7]} offRot={[0.6, 0, 0]} win={[0.48 + (i - 1) * 0.025, 0.57 + (i - 1) * 0.025]}>
            <RoundedBox args={[0.026, 0.075, 0.0025]} radius={0.001} smoothness={2} position={[0.014, 0, -0.001]} material={chrome()} />
          </Part>
        ))}

      {/* puxador na folha livre */}
      {i === 3 && (
        <Part k="puxador" pos={[LW - 0.07, -0.02, 0.012]} off={[0.3, 0.05, 0.9]} offRot={[0, 0.9, 0.3]} win={[0.64, 0.73]}>
          <ArcHandle />
          <Tag k="puxador" dir="ne" position={[0, 0.12, 0.03]} />
        </Part>
      )}
    </group>
  );
}

/** Roldana que corre no trilho, presa ao eixo de uma articulação (j = 2 ou 4) ou o pivô (j = 0). */
function Carriage({ j, tag }: { j: number; tag?: boolean }) {
  const outer = useRef<THREE.Group>(null!);
  const roller = useRef<THREE.Group>(null!);
  const { fold } = useAsm();
  const pivot = j === 0;
  useFrame(() => {
    const x = X0 + j * LW * Math.cos(fold.current);
    outer.current.position.x = x;
    const wheel = roller.current?.children[1];
    if (wheel) wheel.rotation.z = -(x - (X0 + j * LW)) / 0.0105;
  });
  const y = H - 0.02;
  return (
    <group ref={outer} position={[X0 + j * LW, 0, 0]}>
      <Part k="roldanas" pos={[pivot ? 0.016 : 0, y, 0]} off={[0, 0.55, 0.35]} offRot={[0.5, 0.4, 0]} win={[0.53 + j * 0.01, 0.63]}>
        {pivot ? (
          <RoundedBox args={[0.03, 0.026, 0.04]} radius={0.003} smoothness={3} material={chrome()} castShadow />
        ) : (
          <Roller ref={roller} />
        )}
        {/* pino que desce até a folha */}
        <mesh position={[0, -0.022, 0]} material={chrome()}>
          <cylinderGeometry args={[0.004, 0.004, 0.03, 12]} />
        </mesh>
        {tag && <Tag k="roldanas" dir="nw" position={[0, 0.02, 0]} />}
      </Part>
    </group>
  );
}

function Frame() {
  const screwsY = [0.32, 1.05, 1.78];
  return (
    <group>
      {/* trilho superior e guia inferior */}
      <Part k="trilhos" pos={[0, H - 0.017, 0]} rot={[0, 0, Math.PI]} off={[0, 0.95, -0.1]} offRot={[0.25, 0, 0]} win={[0.1, 0.22]}>
        <Profile name="trilhoSuperior" length={W} along="x" />
        <Tag k="trilhos" dir="ne" position={[W / 2 - 0.15, 0.02, 0]} />
      </Part>
      <Part k="trilhos" pos={[0, 0.013, 0]} off={[0, -0.7, 0.1]} offRot={[-0.25, 0, 0]} win={[0.1, 0.22]}>
        <Profile name="trilhoInferior" length={W} along="x" />
      </Part>
      {/* marco: perfis laterais */}
      <Part k="perfis-lat" pos={[-W / 2 - 0.016, H / 2, 0]} rot={[0, Math.PI / 2, 0]} off={[-0.75, 0.05, 0]} offRot={[0, 0, 0.12]} win={[0.12, 0.24]}>
        <Profile name="montante" length={H} along="y" />
      </Part>
      <Part k="perfis-lat" pos={[W / 2 + 0.016, H / 2, 0]} rot={[0, -Math.PI / 2, 0]} off={[0.75, 0.05, 0]} offRot={[0, 0, -0.12]} win={[0.12, 0.24]}>
        <Profile name="montante" length={H} along="y" />
        <Tag k="perfis-lat" dir="ne" position={[0, 0.35, 0]} />
      </Part>

      {/* fixação do marco: parafusos entrando girando, buchas por trás */}
      {screwsY.map((y, n) => (
        <group key={y}>
          <Part k="fixacao" pos={[-W / 2 + 0.0006, y, 0]} rot={[0, 0, -Math.PI / 2]} off={[0.45, 0, 0.3]} spin={14} win={[0.67 + n * 0.02, 0.78 + n * 0.01]}>
            <Screw />
            {n === 1 && <Tag k="fixacao" dir="nw" position={[0, 0, 0]} />}
          </Part>
          <Part k="fixacao" pos={[W / 2 - 0.0006, y, 0]} rot={[0, 0, Math.PI / 2]} off={[-0.45, 0, 0.3]} spin={14} win={[0.67 + n * 0.02, 0.78 + n * 0.01]}>
            <Screw />
          </Part>
          {[-1, 1].map((side) => (
            <Part key={side} k="fixacao" pos={[side * (W / 2 + 0.016), y, 0]} rot={[0, 0, Math.PI / 2]} off={[side * 0.42, 0, 0.3]} win={[0.65 + n * 0.02, 0.74 + n * 0.01]}>
              <mesh material={nylon()}>
                <cylinderGeometry args={[0.0045, 0.0045, 0.03, 12]} />
              </mesh>
            </Part>
          ))}
        </group>
      ))}
    </group>
  );
}

/* --------------------------- câmera e controle ---------------------------- */

/**
 * A cena só é desenhada quando algo muda: a rolagem avança (o progresso mudou)
 * ou a suavização ainda não alcançou o alvo. Parada, não gasta GPU.
 */
function Controller({ progress, shared, live }: { progress: RefObject<number>; shared: AsmCtx; live: boolean }) {
  const target = useMemo(() => new THREE.Vector3(), []);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!live) return;
    let last = Number.NaN;
    let raf = 0;
    const watch = () => {
      if (progress.current !== last) {
        last = progress.current;
        invalidate();
      }
      raf = requestAnimationFrame(watch);
    };
    raf = requestAnimationFrame(watch);
    return () => cancelAnimationFrame(raf);
  }, [live, progress, invalidate]);
  useFrame((state, delta) => {
    // após uma pausa o primeiro intervalo é longo: limita para a suavização não saltar
    const dt = Math.min(delta, 1 / 30);
    const goal = progress.current;
    if (live && Math.abs(shared.p.current - goal) > 3e-4) {
      shared.p.current = THREE.MathUtils.damp(shared.p.current, goal, 5, dt);
      state.invalidate();
    } else shared.p.current = goal;
    const p = shared.p.current;
    shared.fold.current = local(p, 0.83, 0.98) * FOLD_MAX;

    const cam = state.camera as THREE.PerspectiveCamera;
    const { width: vw, height: vh } = state.size;
    const wide = vw >= 960;
    const aspect = vw / vh;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const fit = (w: number, h: number) => Math.max(w / (wide ? 0.56 : 0.86) / (2 * tanHalf * aspect), h / (wide ? 0.8 : 0.3) / (2 * tanHalf));
    // vista explodida (larga) → montada → aberta
    const dExpl = fit(3.3, 4.5);
    const dDoor = fit(1.8, 2.55);
    const dist = keys(p, [
      [0, dExpl],
      [0.1, dExpl * 0.97],
      [0.32, dDoor * 1.08],
      [0.64, dDoor],
      [0.8, dDoor * 0.98],
      [1, dDoor * 1.04],
    ]);
    const yaw = keys(p, [
      [0, 0.72],
      [0.32, 0.36],
      [0.64, 0.2],
      [0.8, 0.12],
      [1, -0.5],
    ]);
    const pitch = keys(p, [
      [0, 0.3],
      [0.32, 0.16],
      [0.64, 0.1],
      [0.8, 0.07],
      [1, 0.3],
    ]);
    const ty = keys(p, [
      [0, H / 2 + 0.22],
      [0.32, H / 2],
      [1, H / 2 - 0.05],
    ]);
    target.set(0, ty, keys(p, [[0.8, 0], [1, -0.15]]));
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    cam.lookAt(target);
    const shiftX = wide ? -0.17 * vw : 0;
    // celular: a peça ocupa a faixa entre o título e o cartão da etapa
    const shiftY = wide ? 0 : 0.045 * vh;
    const v = cam.view;
    if (!v || !v.enabled || v.offsetX !== shiftX || v.offsetY !== shiftY || v.fullWidth !== vw || v.fullHeight !== vh) {
      cam.setViewOffset(vw, vh, shiftX, shiftY, vw, vh);
    }
  });
  return null;
}

function Lights({ quality }: { quality: AsmQuality }) {
  return (
    <>
      <ambientLight intensity={0.14} />
      <directionalLight position={[3, 5, 4]} intensity={1.7} />
      <directionalLight position={[-4, 2, -3]} intensity={0.8} color="#7fd3a4" />
      <Environment resolution={quality === 'high' ? 256 : 128} frames={1}>
        <color attach="background" args={['#1b201e']} />
        <Lightformer form="rect" intensity={0.9} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={5} position={[0, 5, -1]} rotation-x={Math.PI / 2} scale={[12, 1.2, 1]} />
        <Lightformer form="rect" intensity={3.4} position={[-5, 1, 1]} rotation-y={Math.PI / 2} scale={[1, 10, 1]} />
        <Lightformer form="rect" intensity={2.4} position={[5, 1, -1]} rotation-y={-Math.PI / 2} scale={[0.6, 10, 1]} />
        <Lightformer form="rect" intensity={2} color="#7fd3a4" position={[0, 1, -5]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[1, 1.5, 6]} rotation-y={Math.PI} scale={[7, 4, 1]} />
        <Lightformer form="rect" intensity={0.7} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[14, 14, 1]} />
      </Environment>
    </>
  );
}

const Door = forwardRef<THREE.Group>(function Door(_, ref) {
  return (
    <group ref={ref}>
      <Frame />
      {[0, 1, 2, 3].map((i) => (
        <Leaf key={i} i={i} />
      ))}
      <Carriage j={0} />
      <Carriage j={2} tag />
      <Carriage j={4} />
    </group>
  );
});

export default function AssemblyScene({
  progress,
  active = true,
  step,
  showAll = false,
  quality = 'high',
}: {
  progress: RefObject<number>;
  active?: boolean;
  step: number;
  showAll?: boolean;
  quality?: AsmQuality;
}) {
  const [hovered, setHovered] = useState<PartKey | null>(null);
  const [compact] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 959px)').matches);
  const shared = useMemo<AsmCtx>(
    () => ({
      p: { current: progress.current ?? 0 },
      fold: { current: 0 },
      pick: (k) => {
        window.location.href = PARTS[k].href;
      },
      hover: () => {},
      glassMat:
        quality === 'high'
          ? glass('#9fd3b5', 0.9, 0.7)
          : new THREE.MeshPhysicalMaterial({ color: '#cfe9da', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, envMapIntensity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    }),
    [quality],
  );
  shared.hover = (k) => {
    setHovered(k);
    document.body.style.cursor = k ? 'pointer' : '';
  };

  // etiquetas visíveis: todas na vista explodida (ou modo estático); as da etapa atual; nenhuma na abertura
  // no celular só a peça tocada ganha etiqueta (tela pequena); o cartão da etapa já lista as peças com links
  const visible = new Set<PartKey>(
    compact ? [] : showAll || step === 0 ? (Object.keys(PARTS) as PartKey[]) : partsOfStep(step),
  );
  if (hovered) visible.add(hovered);

  return (
    <div className="asm-canvas" data-hover={hovered ?? undefined}>
      <style>{[...visible].map((k) => `.asm-canvas [data-tag="${k}"]{opacity:1;transform:none}`).join('')}{hovered ? `.asm-canvas [data-tag="${hovered}"]{--tag-accent:#fff}` : ''}</style>
      <Canvas
        dpr={[1, quality === 'high' ? 1.5 : 1.25]}
        camera={{ position: [2, 1.5, 5], fov: 30, near: 0.1, far: 40 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        frameloop="demand"
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
        onPointerMissed={() => shared.hover(null)}
      >
        <AdaptiveDpr max={quality === 'high' ? 1.5 : 1.25} />
        <Ctx.Provider value={shared}>
          <Controller progress={progress} shared={shared} live={active} />
          <Backdrop z={-7} />
          <Lights quality={quality} />
          <Door />
          {quality === 'high' && <ContactShadows position={[0, -0.001, 0]} opacity={0.55} scale={6} blur={2.6} far={2.4} resolution={512} color="#000000" />}
        </Ctx.Provider>
      </Canvas>
    </div>
  );
}
