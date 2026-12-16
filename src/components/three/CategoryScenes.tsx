/**
 * Seção editorial de categorias: um único <Canvas> fixo desenha seis "vistas" (drei View),
 * cada uma presa a um painel da página. Assim há um só contexto WebGL, com a mesma luz,
 * o mesmo ambiente de reflexo, a mesma lente e o mesmo tipo de sombra em todas as peças.
 *
 * Comportamentos (ao passar o mouse, focar o link ou, no toque, quando o painel está na tela):
 *  - vidros: as chapas deslizam e os reflexos mudam
 *  - alumínios: os perfis giram e revelam os canais
 *  - ferragens: a dobradiça abre e fecha
 *  - puxadores: o puxador gira em 3D com reflexos metálicos
 *  - roldanas: a roldana gira e percorre o trilho
 *  - acessórios: os componentes se aproximam e se organizam
 *
 * Desempenho: o canvas só desenha quando algo muda (rolagem, redimensionamento ou uma
 * animação em curso). Parada na tela, a seção não gasta GPU.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame, useThree, type ThreeElements } from '@react-three/fiber';
import { ContactShadows, PerspectiveCamera, RoundedBox, View } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GlassHinge, Screw, ScrewHead } from './hardware';
import AdaptiveDpr from './AdaptiveDpr';
import { Lock, Profile, Roller, TubeHandle } from './parts';
import { aluminum, blackNylon, chrome, nylon } from './materials';

export type CatKey = 'vidros' | 'aluminios' | 'ferragens' | 'puxadores' | 'roldanas' | 'acessorios';
export type ShowQuality = 'high' | 'low';

interface Shared {
  hover: MutableRefObject<Record<CatKey, number>>;
  animate: boolean;
  quality: ShowQuality;
}
const Ctx = createContext<Shared | null>(null);
const useShared = () => useContext(Ctx)!;

/** Intervalo do quadro limitado: após uma pausa o primeiro intervalo é longo e faria a animação saltar. */
const step = (delta: number) => Math.min(delta, 1 / 30);

/** Progresso suavizado (0–1) da interação de uma categoria; pede novos quadros enquanto houver movimento. */
function useHover(k: CatKey) {
  const { hover, animate } = useShared();
  const invalidate = useThree((s) => s.invalidate);
  const v = useRef(0);
  return (dt: number) => {
    const target = animate ? hover.current[k] : 0;
    v.current = THREE.MathUtils.damp(v.current, target, 3.2, dt);
    if (Math.abs(target - v.current) < 1e-3) v.current = target;
    if (v.current > 0 || target > 0) invalidate();
    return v.current;
  };
}

/* ---------- ambiente de reflexo compartilhado (um PMREM para todas as vistas) ---------- */
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
function sharedEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  let t = envCache.get(gl);
  if (!t) {
    const pm = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    t = pm.fromScene(room, 0.035).texture;
    room.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    pm.dispose();
    envCache.set(gl, t);
  }
  return t;
}

/* ---------- materiais próprios da vitrine ---------- */
let showGlassMat: THREE.MeshPhysicalMaterial | null = null;
/** Vidro sobre fundo claro: transparente, com reflexo de ambiente e verniz (sem transmissão, para o canvas transparente). */
function showGlass() {
  showGlassMat ??= new THREE.MeshPhysicalMaterial({
    color: '#9cc9b0',
    metalness: 0,
    roughness: 0.02,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 2.6,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  return showGlassMat;
}
let showEdgeMat: THREE.MeshPhysicalMaterial | null = null;
function showEdge() {
  showEdgeMat ??= new THREE.MeshPhysicalMaterial({
    color: '#4f9e74',
    metalness: 0,
    roughness: 0.12,
    transparent: true,
    opacity: 0.9,
    clearcoat: 1,
    envMapIntensity: 1.2,
  });
  return showEdgeMat;
}

/** Chapa de vidro com a borda lapidada esverdeada. */
function Sheet({ w, h, t = 0.01, ...props }: { w: number; h: number; t?: number } & Omit<ThreeElements['group'], 'children'>) {
  const e = t * 1.02;
  return (
    <group {...props}>
      <RoundedBox args={[w, h, t]} radius={t / 2.4} smoothness={3} material={showGlass()} renderOrder={2} />
      {[h / 2 - e / 2, -h / 2 + e / 2].map((y) => (
        <mesh key={`h${y}`} position={[0, y, 0]} material={showEdge()} renderOrder={3}>
          <boxGeometry args={[w * 1.001, e, e]} />
        </mesh>
      ))}
      {[w / 2 - e / 2, -w / 2 + e / 2].map((x) => (
        <mesh key={`v${x}`} position={[x, 0, 0]} material={showEdge()} renderOrder={3}>
          <boxGeometry args={[e, h - 2 * e, e]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- palco comum: lente, luz, reflexo e sombra idênticos ---------- */
interface StageProps {
  children: ReactNode;
  /** raio da peça (m) para enquadrar */
  radius: number;
  center?: [number, number, number];
  yaw?: number;
  pitch?: number;
  /** altura do chão (m) e tamanho da sombra */
  floor: number;
  shadow: number;
  /** quanto do quadro a peça ocupa (0–1) */
  fill?: number;
}
function Stage({ children, radius, center = [0, 0, 0], yaw = 0.6, pitch = 0.22, floor, shadow, fill = 0.86 }: StageProps) {
  const { quality } = useShared();
  const cam = useRef<THREE.PerspectiveCamera>(null);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => {
    scene.environment = sharedEnv(gl);
    scene.environmentIntensity = 0.85;
  }, [scene, gl]);
  const c = useMemo(() => new THREE.Vector3(...center), [center]);
  useFrame(({ size }) => {
    const camera = cam.current;
    if (!camera || !size.width || !size.height) return;
    const aspect = size.width / size.height;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(radius / tan, radius / (tan * aspect)) / fill;
    camera.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
    camera.lookAt(c);
    camera.near = d / 20;
    camera.far = d * 6;
    camera.updateProjectionMatrix();
  });
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault fov={26} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} />
      <directionalLight position={[-4, 2, -3]} intensity={0.6} color="#cfeedd" />
      {children}
      {quality === 'high' ? (
        <ContactShadows position={[center[0], floor, center[2]]} scale={shadow} blur={2.6} far={shadow / 3} opacity={0.5} resolution={256} color="#0b1a12" />
      ) : (
        <BlobShadow y={floor} size={shadow} x={center[0]} z={center[2]} />
      )}
    </>
  );
}

let blobTex: THREE.CanvasTexture | null = null;
/** Sombra suave barata (aparelhos modestos). */
function BlobShadow({ x, y, z, size }: { x: number; y: number; z: number; size: number }) {
  blobTex ??= (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(10,26,18,0.34)');
    gr.addColorStop(1, 'rgba(10,26,18,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(cv);
  })();
  return (
    <mesh position={[x, y + 0.0005, z]} rotation-x={-Math.PI / 2} scale={[size * 0.5, size * 0.3, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={blobTex} transparent depthWrite={false} />
    </mesh>
  );
}

/* =========================================================================
   Peças protagonistas
   ========================================================================= */

/** VIDROS — três chapas num trilho: deslizam e os reflexos percorrem o vidro. */
function Glasses() {
  const h = useHover('vidros');
  const scene = useThree((s) => s.scene);
  const sheets = useRef<(THREE.Group | null)[]>([]);
  const W = 0.62;
  const H = 1.05;
  useFrame((_, delta) => {
    const dt = step(delta);
    const p = h(dt);
    sheets.current.forEach((g, i) => {
      if (!g) return;
      const k = i - 1;
      g.position.x = k * (0.09 + p * 0.3);
      g.rotation.y = k * p * 0.1;
    });
    // o ambiente gira com a interação: o reflexo corre pelas chapas
    scene.environmentRotation.y = -0.6 + p * 1.5;
  });
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(el) => void (sheets.current[i] = el)} position={[0, H / 2 + 0.02, (1 - i) * 0.07]}>
          <Sheet w={W} h={H} t={0.012} />
        </group>
      ))}
      {/* trilho inferior onde as folhas correm */}
      <Profile name="trilhoInferior" length={1.2} along="x" position={[0, 0.006, 0]} scale={[1, 1, 2.6]} />
    </group>
  );
}

/** ALUMÍNIOS — perfis curtos que giram sobre o próprio eixo e mostram os canais. */
function Aluminum() {
  const h = useHover('aluminios');
  const group = useRef<THREE.Group>(null);
  const bars = useRef<(THREE.Group | null)[]>([]);
  const items = [
    { name: 'trilhoSuperior' as const, pos: [0, 0.03, -0.11] as const, base: 0 },
    { name: 'montante' as const, pos: [0.02, 0.1, 0] as const, base: 0.3 },
    { name: 'folha' as const, pos: [0.04, 0.03, 0.1] as const, base: -0.2 },
  ];
  useFrame((_, delta) => {
    const dt = step(delta);
    const p = h(dt);
    bars.current.forEach((g, i) => {
      if (!g) return;
      // giro escalonado: cada perfil vira um pouco depois do anterior
      const local = THREE.MathUtils.clamp(p * 1.35 - i * 0.17, 0, 1);
      const e = local * local * (3 - 2 * local);
      g.rotation.x = items[i].base + e * Math.PI * 0.5;
    });
    if (group.current) group.current.rotation.y = -0.35 + p * 0.55;
  });
  return (
    <group ref={group}>
      {items.map((it, i) => (
        <group key={it.name} ref={(el) => void (bars.current[i] = el)} position={[it.pos[0], it.pos[1], it.pos[2]]}>
          <Profile name={it.name} length={0.46} along="x" scale={1.9} />
        </group>
      ))}
    </group>
  );
}

/** FERRAGENS — dobradiça vidro/vidro abrindo e fechando. */
function Hinge() {
  const h = useHover('ferragens');
  const leaf = useRef<THREE.Group>(null);
  const phase = useRef(0);
  useFrame((_, delta) => {
    const dt = step(delta);
    const p = h(dt);
    phase.current += dt * (0.4 + p * 1.8);
    const swing = (1 - Math.cos(phase.current)) / 2; // 0→1→0
    if (leaf.current) leaf.current.rotation.y = 0.28 + p * swing * 1.45;
  });
  const glassSlip = (side: 1 | -1) => (
    <Sheet w={0.11} h={0.15} t={0.008} position={[side * (0.012 + 0.055), 0, 0]} />
  );
  return (
    <group position={[0, 0.085, 0]} rotation-y={-0.2}>
      <GlassHinge leafRef={leaf} glass={0.008} fixedChildren={glassSlip(-1)} leafChildren={glassSlip(1)} />
    </group>
  );
}

/** PUXADORES — puxador tubular "H" girando, os reflexos correm pelo inox. */
function Handle() {
  const h = useHover('puxadores');
  const invalidate = useThree((s) => s.invalidate);
  const g = useRef<THREE.Group>(null);
  const v = useRef(0);
  useFrame((_, delta) => {
    const dt = step(delta);
    const p = h(dt);
    const obj = g.current;
    if (!obj) return;
    v.current = THREE.MathUtils.damp(v.current, p > 0.5 ? 2.6 : 0, 2.4, dt);
    if (p > 0.5 || v.current > 0.25) obj.rotation.y += v.current * dt;
    else {
      // volta para a pose de repouso mais próxima
      const rest = -0.95 + Math.round((obj.rotation.y + 0.95) / (Math.PI * 2)) * Math.PI * 2;
      obj.rotation.y = THREE.MathUtils.damp(obj.rotation.y, rest, 2.2, dt);
      // ainda voltando para o repouso: continua desenhando
      if (Math.abs(obj.rotation.y - rest) > 1e-3) invalidate();
      else obj.rotation.y = rest;
    }
  });
  return (
    <group ref={g} position={[0, 0.33, 0]} rotation={[0, -0.95, 0]}>
      <group rotation-z={-0.5}>
        <TubeHandle length={0.6} spacing={0.4} />
      </group>
    </group>
  );
}

/** ROLDANAS — roldana correndo no trilho, a roda gira conforme anda. */
function Rollers() {
  const h = useHover('roldanas');
  const roller = useRef<THREE.Group>(null);
  const wheel = useRef(0);
  const x = useRef(-0.1);
  const phase = useRef(0);
  useFrame((_, delta) => {
    const dt = step(delta);
    const p = h(dt);
    phase.current += dt * 1.25 * p;
    const target = THREE.MathUtils.lerp(-0.1, Math.sin(phase.current - Math.PI / 2) * 0.11, p);
    const nx = THREE.MathUtils.damp(x.current, target, 6, dt);
    wheel.current -= (nx - x.current) / 0.0142; // rolamento sem escorregar
    x.current = nx;
    const r = roller.current;
    if (r) {
      r.position.x = nx;
      const w = r.children[0]?.children[1]; // roda da roldana
      if (w) w.rotation.z = wheel.current;
    }
  });
  return (
    <group>
      <Profile name="trilhoInferior" length={0.34} along="x" position={[0, 0.013, 0]} />
      <group ref={roller} position={[-0.1, 0.013 + 0.0232, 0.01225]}>
        <Roller />
      </group>
    </group>
  );
}

/** ACESSÓRIOS — componentes espalhados que se aproximam e se organizam em fila. */
function Accessories() {
  const h = useHover('acessorios');
  const refs = useRef<(THREE.Group | null)[]>([]);
  const parts = useMemo(() => {
    // [componente, pose espalhada, pose organizada]
    type Pose = { p: [number, number, number]; r: [number, number, number] };
    const L = (p: [number, number, number], r: [number, number, number] = [0, 0, 0]): Pose => ({ p, r });
    return [
      { el: <Lock finish="preto" />, a: L([-0.144, 0.013, -0.022], [Math.PI / 2, 0, 0.9]), b: L([-0.12, 0.008, 0], [Math.PI / 2, 0, 0]) },
      { el: <Lock finish="natural" />, a: L([0.122, 0.013, 0.050], [Math.PI / 2, 0, -2.3]), b: L([-0.08, 0.008, 0], [Math.PI / 2, 0, 0]) },
      { el: <Screw />, a: L([-0.043, 0.003, 0.079], [Math.PI / 2, 0, 1.2]), b: L([-0.035, 0.003, -0.012], [Math.PI / 2, 0, 0]) },
      { el: <Screw />, a: L([0.058, 0.003, -0.072], [Math.PI / 2, 0, -0.7]), b: L([-0.02, 0.003, -0.012], [Math.PI / 2, 0, 0]) },
      { el: <Screw />, a: L([0.158, 0.003, -0.014], [Math.PI / 2, 0, 2.6]), b: L([-0.005, 0.003, -0.012], [Math.PI / 2, 0, 0]) },
      { el: <Bucha />, a: L([-0.108, 0.0045, 0.086], [0, 0, Math.PI / 2 + 0.4]), b: L([-0.035, 0.0045, 0.03], [0, Math.PI / 2, Math.PI / 2]) },
      { el: <Bucha />, a: L([0.014, 0.0045, 0.108], [0, 1.9, Math.PI / 2]), b: L([-0.005, 0.0045, 0.03], [0, Math.PI / 2, Math.PI / 2]) },
      { el: <Ponteira />, a: L([0.072, 0.006, 0.086], [0, 0.6, 0]), b: L([0.04, 0.006, 0.02], [0, 0, 0]) },
      { el: <Ponteira />, a: L([-0.173, 0.006, 0.058], [0, -1.1, 0]), b: L([0.04, 0.006, -0.02], [0, 0, 0]) },
      { el: <Canopla />, a: L([0.014, 0.003, -0.108], [0, 0, 0]), b: L([0.095, 0.003, 0.02], [0, 0, 0]) },
      { el: <Canopla />, a: L([0.194, 0.003, 0.094], [0, 0, 0]), b: L([0.095, 0.003, -0.025], [0, 0, 0]) },
    ];
  }, []);
  const q1 = useMemo(() => new THREE.Quaternion(), []);
  const q2 = useMemo(() => new THREE.Quaternion(), []);
  const eu = useMemo(() => new THREE.Euler(), []);
  useFrame((_, delta) => {
    const dt = step(delta);
    const p = h(dt);
    refs.current.forEach((g, i) => {
      if (!g) return;
      const it = parts[i];
      // cada peça chega em seu tempo
      const local = THREE.MathUtils.clamp(p * 1.4 - (i % 5) * 0.08, 0, 1);
      const e = local * local * (3 - 2 * local);
      const lift = Math.sin(e * Math.PI) * 0.035; // arco ao se mover
      g.position.set(
        THREE.MathUtils.lerp(it.a.p[0], it.b.p[0], e),
        THREE.MathUtils.lerp(it.a.p[1], it.b.p[1], e) + lift,
        THREE.MathUtils.lerp(it.a.p[2], it.b.p[2], e),
      );
      q1.setFromEuler(eu.set(...it.a.r));
      q2.setFromEuler(eu.set(...it.b.r));
      g.quaternion.slerpQuaternions(q1, q2, e);
    });
  });
  return (
    <group>
      {parts.map((it, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)} position={it.a.p}>
          {it.el}
        </group>
      ))}
    </group>
  );
}

function Bucha() {
  return (
    <group>
      <mesh material={nylon()}>
        <cylinderGeometry args={[0.0045, 0.0038, 0.032, 18]} />
      </mesh>
      {[-0.008, 0, 0.008].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={nylon()}>
          <torusGeometry args={[0.0044, 0.0009, 6, 18]} />
        </mesh>
      ))}
    </group>
  );
}
function Ponteira() {
  return <RoundedBox args={[0.034, 0.012, 0.022]} radius={0.003} smoothness={3} material={blackNylon()} />;
}
function Canopla() {
  return (
    <group>
      <mesh material={chrome()}>
        <cylinderGeometry args={[0.016, 0.018, 0.006, 40]} />
      </mesh>
      <ScrewHead r={0.0035} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0034, 0]} />
    </group>
  );
}

/* ---------- configuração de cada vista ---------- */
const SCENES: Record<CatKey, { el: ReactNode; stage: Omit<StageProps, 'children'> }> = {
  vidros: { el: <Glasses />, stage: { radius: 0.72, center: [0, 0.52, 0], yaw: 0.55, pitch: 0.12, floor: 0, shadow: 2.2, fill: 0.92 } },
  aluminios: { el: <Aluminum />, stage: { radius: 0.5, center: [0.02, 0.08, 0], yaw: 0.85, pitch: 0.32, floor: -0.06, shadow: 1.6, fill: 0.95 } },
  ferragens: { el: <Hinge />, stage: { radius: 0.14, center: [0, 0.085, 0], yaw: 0.5, pitch: 0.16, floor: 0, shadow: 0.5, fill: 0.9 } },
  puxadores: { el: <Handle />, stage: { radius: 0.3, center: [0, 0.33, 0], yaw: 0.4, pitch: 0.12, floor: 0.06, shadow: 0.9, fill: 0.96 } },
  roldanas: { el: <Rollers />, stage: { radius: 0.17, center: [0, 0.03, 0], yaw: 0.55, pitch: 0.36, floor: 0, shadow: 0.6, fill: 0.98 } },
  acessorios: { el: <Accessories />, stage: { radius: 0.15, center: [0.01, 0.01, 0], yaw: 0.15, pitch: 0.8, floor: 0, shadow: 0.7, fill: 0.95 } },
};

/** Limpa o canvas inteiro a cada quadro antes das vistas (o fundo é o próprio painel da página). */
function Clear() {
  useFrame(({ gl }) => {
    gl.setScissorTest(false);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, true, true);
  }, 0);
  return null;
}

function Ready({ onReady }: { onReady?: () => void }) {
  const n = useRef(0);
  useFrame(({ invalidate }) => {
    if (++n.current === 3) onReady?.();
    else if (n.current < 3) invalidate();
  });
  return null;
}

/**
 * Pede quadros quando a página rola ou muda de tamanho (as vistas acompanham os painéis)
 * e expõe `kick` para a página avisar de uma interação (mouse, foco, toque).
 */
function Invalidator({ kick }: { kick: MutableRefObject<() => void> }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const on = () => invalidate();
    kick.current = on;
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    on();
    return () => {
      kick.current = () => {};
      removeEventListener('scroll', on);
      removeEventListener('resize', on);
    };
  }, [invalidate, kick]);
  return null;
}

export default function CategoryScenes({
  targets,
  hover,
  kick,
  quality,
  animate,
  active,
  onReady,
}: {
  targets: Record<CatKey, RefObject<HTMLElement | null>>;
  hover: MutableRefObject<Record<CatKey, number>>;
  kick: MutableRefObject<() => void>;
  quality: ShowQuality;
  animate: boolean;
  active: boolean;
  onReady?: () => void;
}) {
  const shared = useMemo<Shared>(() => ({ hover, animate, quality }), [hover, animate, quality]);
  return (
    <Canvas
      className="cats-canvas"
      dpr={[1, quality === 'high' ? 1.5 : 1.25]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      frameloop={active ? 'demand' : 'never'}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.setClearColor(0x000000, 0);
      }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      <Clear />
      <Ready onReady={onReady} />
      <Invalidator kick={kick} />
      <AdaptiveDpr max={quality === 'high' ? 1.5 : 1.25} />
      <Ctx.Provider value={shared}>
        {(Object.keys(SCENES) as CatKey[]).map((k) => (
          <View key={k} track={targets[k] as RefObject<HTMLElement>}>
            <Ctx.Provider value={shared}>
              <Stage {...SCENES[k].stage}>{SCENES[k].el}</Stage>
            </Ctx.Provider>
          </View>
        ))}
      </Ctx.Provider>
    </Canvas>
  );
}
