/** Iluminação de estúdio: softboxes longos geram reflexos contínuos no alumínio e no vidro. */
import { useMemo } from 'react';
import * as THREE from 'three';
import { Environment, Lightformer } from '@react-three/drei';

/** Fundo da cena: gradiente escuro com brilho verde, visto através (e refratado) pelo vidro. */
export function Backdrop({ z = -7 }: { z?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(150, 110, 10, 128, 128, 190);
    grad.addColorStop(0, '#11492f');
    grad.addColorStop(0.3, '#08281a');
    grad.addColorStop(0.7, '#050d09');
    grad.addColorStop(1, '#040605');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <mesh position={[0, 0, z]} scale={[26, 15, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} toneMapped={false} depthWrite={false} />
    </mesh>
  );
}

export function Studio({ accent = '#7fd3a4', intensity = 1 }: { accent?: string; intensity?: number }) {
  return (
    <>
      <ambientLight intensity={0.12 * intensity} />
      <directionalLight position={[3, 5, 4]} intensity={1.6 * intensity} color="#ffffff" />
      <directionalLight position={[-4, 1.5, -3]} intensity={0.9 * intensity} color={accent} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#1b201e']} />
        {/* cúpula suave: dá corpo ao alumínio natural */}
        <Lightformer form="rect" intensity={0.9} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        {/* faixa superior (luz de teto) */}
        <Lightformer form="rect" intensity={5} position={[0, 5, -1]} rotation-x={Math.PI / 2} scale={[12, 1.2, 1]} />
        {/* faixas laterais verticais: reflexo longo nos perfis */}
        <Lightformer form="rect" intensity={3.2} position={[-5, 0.5, 1]} rotation-y={Math.PI / 2} scale={[1, 9, 1]} />
        <Lightformer form="rect" intensity={2.4} position={[5, 0.5, -1]} rotation-y={-Math.PI / 2} scale={[0.6, 9, 1]} />
        {/* luz de recorte esverdeada (identidade) */}
        <Lightformer form="rect" intensity={2} color={accent} position={[0, 1, -5]} scale={[8, 3, 1]} />
        {/* rebatedor frontal grande (luz de produto) */}
        <Lightformer form="rect" intensity={1.4} position={[1, 1, 6]} rotation-y={Math.PI} scale={[7, 4, 1]} />
        <Lightformer form="circle" intensity={0.8} position={[0, -2, 5]} scale={4} />
        {/* rebatedor de piso */}
        <Lightformer form="rect" intensity={0.7} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={[14, 14, 1]} />
      </Environment>
    </>
  );
}
