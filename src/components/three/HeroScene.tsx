/**
 * Hero: composição de vitrine com produtos reais do catálogo flutuando em estúdio.
 * Porta de vidro temperado com dobradiças e puxador, perfis, trilho, dobradiça em macro,
 * puxador barra chata, roldana, fecho e parafusos. Cena decorativa (aria-hidden).
 */
import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Profile, Roller, Lock, TubeHandle } from './parts';
import { FlatBarHandle, GlassHinge, GlassSheet, Screw } from './hardware';
import { aluminum, glass } from './materials';
import AdaptiveDpr from './AdaptiveDpr';

export type HeroQuality = 'high' | 'low';

const damp = THREE.MathUtils.damp;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/* ---------------------------- estado partilhado --------------------------- */
interface Shared {
  animate: boolean;
  /** cursor suavizado (-1..1) */
  pointer: THREE.Vector2;
  /** tempo da cena (congelado sem animação) */
  time: { t: number };
}
const SceneCtx = createContext<Shared | null>(null);
const useShared = () => useContext(SceneCtx)!;

/* ------------------------------- flutuação -------------------------------- */
interface FloatProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** amplitude vertical (m) */
  amp?: number;
  /** velocidade (rad/s) — valores baixos: movimento lento */
  speed?: number;
  phase?: number;
  /** oscilação de rotação (rad) */
  wobble?: number;
  /** atraso de entrada (s) */
  delay?: number;
  children: ReactNode;
}

/** Cada peça flutua com ritmo próprio e pequenas rotações; entra subindo devagar. */
function Floater({ position, rotation = [0, 0, 0], scale = 1, amp = 0.03, speed = 0.5, phase = 0, wobble = 0.05, delay = 0, children }: FloatProps) {
  const g = useRef<THREE.Group>(null!);
  const { time } = useShared();
  useFrame(() => {
    const t = time.t;
    const k = easeOut(clamp01((t - delay) / 2.6));
    const s = t * speed + phase;
    g.current.position.set(
      position[0] + Math.sin(s * 0.7) * amp * 0.35,
      position[1] + Math.sin(s) * amp - (1 - k) * 0.55,
      position[2] + Math.cos(s * 0.8) * amp * 0.3,
    );
    g.current.rotation.set(
      rotation[0] + Math.sin(s * 0.9 + 1) * wobble * 0.6 + (1 - k) * 0.25,
      rotation[1] + Math.sin(s * 0.6) * wobble,
      rotation[2] + Math.cos(s * 0.75) * wobble * 0.5,
    );
  });
  return (
    <group ref={g} position={position} rotation={rotation} scale={scale}>
      {children}
    </group>
  );
}

/* ------------------------------ peças da cena ----------------------------- */

/** Porta de vidro temperado 10 mm com painel fixo, dobradiças vidro/vidro e puxador tubular. */
function GlassDoor() {
  const leaf = useRef<THREE.Group>(null!);
  const { time } = useShared();
  const mat = useMemo(() => glass('#9fd3b5', 0.9, 0.85), []);
  const H = 1.62;
  const fixedW = 0.34;
  const doorW = 0.92;
  const gap = 0.006;
  useFrame(() => {
    // a porta abre e fecha poucos graus, como se fosse testada no balcão
    const t = time.t;
    leaf.current.rotation.y = -0.16 - Math.sin(t * 0.22) * 0.12;
  });
  return (
    <group>
      <GlassSheet w={fixedW} h={H} t={0.01} material={mat} position={[-fixedW / 2 - gap, 0, 0]} />
      {/* dobradiças no eixo entre o fixo e a porta */}
      <GlassHinge position={[0, H / 2 - 0.2, 0]} />
      <GlassHinge position={[0, -H / 2 + 0.2, 0]} />
      <group ref={leaf}>
        <GlassSheet w={doorW} h={H} t={0.01} material={mat} position={[doorW / 2 + gap, 0, 0]} />
        <TubeHandle length={0.6} spacing={0.38} position={[doorW - 0.1, -0.02, 0]} />
      </group>
    </group>
  );
}

/** Dobradiça em macro, abrindo e fechando devagar, com recortes de vidro nas placas. */
function MacroHinge() {
  const leaf = useRef<THREE.Group>(null!);
  const { time } = useShared();
  const mat = useMemo(() => glass('#9fd3b5', 0.9, 0.85), []);
  useFrame(() => {
    const c = (Math.sin(time.t * 0.35 - 1) + 1) / 2;
    leaf.current.rotation.y = 0.15 + easeOut(c) * 0.95;
  });
  const slip = (x: number) => <GlassSheet w={0.08} h={0.07} t={0.01} material={mat} position={[x, 0, 0]} />;
  return <GlassHinge leafRef={leaf} fixedChildren={slip(-0.05)} leafChildren={slip(0.05)} />;
}

/* ------------------------------- iluminação ------------------------------- */

/**
 * Softboxes que giram com o cursor: os reflexos correm pelo vidro e pelo alumínio.
 * O ambiente é desenhado uma única vez; o giro acontece pela rotação do mapa de reflexo
 * (antes o cubo de reflexos era redesenhado a cada quadro, o maior custo da cena).
 */
function StudioLights({ quality }: { quality: HeroQuality }) {
  const { pointer, time } = useShared();
  const scene = useThree((s) => s.scene);
  useFrame(() => {
    scene.environmentRotation.set(pointer.y * 0.28, -(pointer.x * 0.55 + Math.sin(time.t * 0.05) * 0.12), 0);
  });
  return (
    <Environment resolution={quality === 'high' ? 256 : 128} frames={1}>
      <color attach="background" args={['#101614']} />
      <group>
        <Lightformer form="rect" intensity={0.7} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={6} position={[0, 5, -1]} rotation-x={Math.PI / 2} scale={[10, 0.9, 1]} />
        <Lightformer form="rect" intensity={4} position={[-5, 0.5, 1.5]} rotation-y={Math.PI / 2} scale={[0.8, 10, 1]} />
        <Lightformer form="rect" intensity={2.6} position={[5, 1, -1]} rotation-y={-Math.PI / 2} scale={[0.5, 10, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#6fd09a" position={[0, 1, -6]} scale={[9, 3, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[2, 1.5, 6]} rotation-y={Math.PI} scale={[6, 3.5, 1]} />
        <Lightformer form="ring" intensity={2} position={[-2.5, 2.5, 5]} scale={1.6} />
        <Lightformer form="rect" intensity={0.6} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[14, 14, 1]} />
      </group>
    </Environment>
  );
}

/** Fundo: verde escuro, feixe de luz direcionado e textura industrial (escovado + chapa perfurada). */
function IndustrialBackdrop() {
  const tex = useMemo(() => {
    const W = 1024;
    const H = 640;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#06130d');
    base.addColorStop(1, '#030806');
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    // feixe de luz vindo do alto, à direita
    const beam = g.createRadialGradient(W * 0.68, H * 0.32, 10, W * 0.66, H * 0.4, W * 0.55);
    beam.addColorStop(0, 'rgba(32,120,78,0.95)');
    beam.addColorStop(0.35, 'rgba(14,70,44,0.7)');
    beam.addColorStop(1, 'rgba(4,14,9,0)');
    g.fillStyle = beam;
    g.fillRect(0, 0, W, H);
    // escovado horizontal discreto
    for (let i = 0; i < 1400; i++) {
      const y = Math.random() * H;
      const a = 0.012 + Math.random() * 0.028;
      g.strokeStyle = `rgba(200,230,210,${a})`;
      g.lineWidth = 1;
      g.beginPath();
      const x = Math.random() * W;
      g.moveTo(x, y);
      g.lineTo(x + 60 + Math.random() * 260, y);
      g.stroke();
    }
    // chapa perfurada (malha de furos) só na área iluminada
    g.save();
    const mask = g.createRadialGradient(W * 0.7, H * 0.38, 0, W * 0.7, H * 0.38, W * 0.42);
    mask.addColorStop(0, 'rgba(0,0,0,0.13)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mask;
    for (let y = 6; y < H; y += 9) {
      for (let x = (y / 9) % 2 ? 10.5 : 6; x < W; x += 9) {
        g.beginPath();
        g.arc(x, y, 1.3, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    // vinheta
    const v = g.createRadialGradient(W * 0.55, H * 0.45, H * 0.3, W * 0.55, H * 0.45, W * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.65)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <mesh position={[0, 0, -9]} scale={[22, 13.75, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

/* --------------------------------- rig ----------------------------------- */

function Composition({ quality }: { quality: HeroQuality }) {
  const shared = useShared();
  const root = useRef<THREE.Group>(null!);
  const { viewport, camera, size } = useThree();
  const vp = viewport.getCurrentViewport(camera, new THREE.Vector3(0, 0, 0));
  const narrow = size.width < 760 || vp.aspect < 0.95;
  // enquadramento: no desktop a composição fica à direita do texto; no celular, na metade de cima
  const s = narrow ? Math.min(0.56, vp.width / 3.1) : THREE.MathUtils.clamp(vp.width / 6, 0.6, 0.95);
  const cx = narrow ? 0.02 : vp.width * 0.25;
  const cy = narrow ? vp.height * 0.25 : 0.1;
  const full = quality === 'high';

  useFrame((_, dt) => {
    const { pointer } = shared;
    root.current.rotation.y = damp(root.current.rotation.y, -0.06 + pointer.x * 0.07, 2, dt);
    root.current.rotation.x = damp(root.current.rotation.x, -pointer.y * 0.045, 2, dt);
  });

  return (
    <group position={[cx, cy, 0]} scale={s}>
      <group ref={root}>
        {/* peça central: porta de vidro com dobradiças e puxador */}
        <Floater position={[0.05, 0.08, -0.85]} rotation={[0.04, -0.5, 0.02]} amp={0.025} speed={0.32} phase={0.3} wobble={0.025} delay={0}>
          <GlassDoor />
        </Floater>

        {/* trilho superior atravessando a base */}
        <Floater position={[0.02, -1.0, 0.1]} rotation={[0.42, -0.3, 0.06]} amp={0.03} speed={0.38} phase={1.4} wobble={0.03} delay={0.15}>
          <Profile name="trilhoSuperior" length={2.0} along="x" rotation={[0, 0, Math.PI]} />
        </Floater>

        {/* montante inclinado atrás, à direita */}
        <Floater position={[1.02, 0.12, -0.35]} rotation={[0.1, 0.35, -0.32]} amp={0.035} speed={0.42} phase={2.2} wobble={0.04} delay={0.3}>
          <Profile name="montante" length={1.35} along="y" />
        </Floater>

        {/* perfil de folha no alto */}
        <Floater position={[-0.45, 0.98, 0.15]} rotation={[0.5, 0.6, 0.85]} amp={0.03} speed={0.47} phase={0.8} wobble={0.06} delay={0.4}>
          <Profile name="folha" length={0.7} />
        </Floater>

        {/* perfil em corte, em escala de vitrine: mostra os canais internos */}
        <Floater position={[-0.82, -0.32, 0.75]} rotation={[0.42, 0.62, 0.05]} scale={2.5} amp={0.012} speed={0.4} phase={3.1} wobble={0.07} delay={0.5}>
          <Profile name="vitrine" length={0.11} />
        </Floater>

        {/* dobradiça cromada em macro */}
        <Floater position={[-0.6, 0.45, 1.05]} rotation={[0.2, 0.55, -0.12]} scale={4.4} amp={0.006} speed={0.5} phase={1.9} wobble={0.06} delay={0.6}>
          <MacroHinge />
        </Floater>

        {/* puxador barra chata inox */}
        <Floater position={[1.0, -0.5, 0.55]} rotation={[0.25, -0.75, 0.42]} scale={1.5} amp={0.02} speed={0.44} phase={4.2} wobble={0.06} delay={0.7}>
          <FlatBarHandle length={0.42} spacing={0.3} />
        </Floater>

        {/* roldana */}
        <Floater position={[0.72, 0.92, 0.5]} rotation={[0.25, -0.6, 0.15]} scale={3.6} amp={0.008} speed={0.55} phase={2.7} wobble={0.08} delay={0.8}>
          <Roller />
        </Floater>

        {/* fecho concha */}
        <Floater position={[-0.12, -0.72, 1.0]} rotation={[0.3, 0.4, 1.2]} scale={3.2} amp={0.008} speed={0.5} phase={5} wobble={0.08} delay={0.9}>
          <Lock finish="natural" />
        </Floater>

        {full && (
          <>
            <Floater position={[0.42, -0.42, 1.3]} rotation={[0.9, 0.3, 0.6]} scale={4} amp={0.006} speed={0.6} phase={0.5} wobble={0.12} delay={1}>
              <Screw />
            </Floater>
            <Floater position={[0.62, 0.42, 1.25]} rotation={[-0.4, 0.2, -0.9]} scale={4} amp={0.006} speed={0.52} phase={3.6} wobble={0.12} delay={1.05}>
              <Screw />
            </Floater>
            <Floater position={[0.98, 0.5, 0.7]} rotation={[0.6, -0.5, 2.1]} scale={4} amp={0.007} speed={0.57} phase={2} wobble={0.12} delay={1.1}>
              <Screw />
            </Floater>
          </>
        )}
      </group>
    </group>
  );
}

/** Câmera com parallax discreto; o cursor é suavizado antes de mover qualquer coisa. */
function CameraRig({ shared }: { shared: Shared }) {
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    if (shared.animate) {
      shared.time.t += Math.min(dt, 0.05);
      shared.pointer.x = damp(shared.pointer.x, state.pointer.x, 2.2, dt);
      shared.pointer.y = damp(shared.pointer.y, state.pointer.y, 2.2, dt);
    }
    const cam = state.camera;
    cam.position.x = shared.pointer.x * 0.16;
    cam.position.y = 0.05 + shared.pointer.y * 0.09;
    cam.lookAt(target);
  });
  return null;
}

/** Luz-chave que projeta sombras suaves na parede atrás da composição. */
function KeyLight({ quality }: { quality: HeroQuality }) {
  const ref = useRef<THREE.DirectionalLight>(null!);
  const { viewport, camera } = useThree();
  const vp = viewport.getCurrentViewport(camera, new THREE.Vector3(0, 0, -2));
  const shadows = quality === 'high';
  const frame = useRef(0);
  // as peças flutuam devagar: atualizar a sombra em quadros alternados não se percebe e corta um passe inteiro
  useFrame(({ gl }) => {
    if (!shadows) return;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = (frame.current++ & 1) === 0;
  });
  return (
    <>
      <ambientLight intensity={0.16} />
      <directionalLight
        ref={ref}
        position={[-2.2, 3.4, 5]}
        intensity={2.3}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={4}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={1}
        shadow-camera-far={16}
      />
      <directionalLight position={[4, -1, -2]} intensity={0.9} color="#7fd3a4" />
      {shadows && (
        <mesh position={[0, 0, -2.4]} receiveShadow>
          <planeGeometry args={[vp.width * 1.6, vp.height * 1.6]} />
          <shadowMaterial transparent opacity={0.32} />
        </mesh>
      )}
    </>
  );
}

export default function HeroScene({
  animate = true,
  quality = 'high',
  onReady,
}: {
  animate?: boolean;
  quality?: HeroQuality;
  onReady?: () => void;
}) {
  const shared = useMemo<Shared>(() => ({ animate, pointer: new THREE.Vector2(), time: { t: animate ? 0 : 3.2 } }), []);
  shared.animate = animate;
  // material de alumínio criado antes do primeiro quadro (evita troca de shader no meio da entrada)
  useMemo(() => aluminum('natural'), []);
  return (
    <Canvas
      dpr={[1, quality === 'high' ? 1.5 : 1.25]}
      shadows={quality === 'high' ? 'percentage' : false}
      camera={{ position: [0, 0.05, 6], fov: 28, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      frameloop={animate ? 'always' : 'demand'}
      eventSource={typeof document !== 'undefined' ? document.documentElement : undefined}
      eventPrefix="client"
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        requestAnimationFrame(() => onReady?.());
      }}
      aria-hidden="true"
    >
      <AdaptiveDpr max={quality === 'high' ? 1.5 : 1.25} />
      <SceneCtx.Provider value={shared}>
        <CameraRig shared={shared} />
        <IndustrialBackdrop />
        <StudioLights quality={quality} />
        <KeyLight quality={quality} />
        <Composition quality={quality} />
      </SceneCtx.Provider>
    </Canvas>
  );
}
