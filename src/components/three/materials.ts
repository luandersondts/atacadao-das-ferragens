/** Materiais físicos: alumínio escovado, alumínio anodizado, inox, vidro temperado e borracha. */
import * as THREE from 'three';

let brushedTex: THREE.CanvasTexture | null = null;

/** Textura de escovado gerada em canvas (sem download de imagens). */
function brushedTexture(): THREE.CanvasTexture {
  if (brushedTex) return brushedTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgb(118,118,118)';
  ctx.fillRect(0, 0, size, size);
  // riscos finos ao longo do comprimento (eixo V da extrusão)
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * size;
    const v = 90 + Math.random() * 70;
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.08 + Math.random() * 0.22})`;
    ctx.lineWidth = Math.random() < 0.85 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 2, size);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 0.5);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  brushedTex = t;
  return t;
}

export type Finish = 'natural' | 'preto' | 'bronze' | 'branco';

const FINISH: Record<Finish, { color: string; metalness: number; roughness: number }> = {
  natural: { color: '#dfe3e1', metalness: 1, roughness: 0.3 },
  preto: { color: '#1e2120', metalness: 0.85, roughness: 0.42 },
  bronze: { color: '#6b5440', metalness: 0.9, roughness: 0.38 },
  branco: { color: '#ecedeb', metalness: 0.1, roughness: 0.45 },
};

const mats = new Map<string, THREE.Material>();

export function aluminum(finish: Finish = 'natural'): THREE.MeshPhysicalMaterial {
  const key = `al:${finish}`;
  if (!mats.has(key)) {
    const f = FINISH[finish];
    const tex = brushedTexture();
    mats.set(
      key,
      new THREE.MeshPhysicalMaterial({
        color: f.color,
        metalness: f.metalness,
        roughness: f.roughness,
        roughnessMap: tex,
        clearcoat: finish === 'natural' ? 0.15 : 0.3,
        clearcoatRoughness: 0.35,
        envMapIntensity: 1.5,
      }),
    );
  }
  return mats.get(key) as THREE.MeshPhysicalMaterial;
}

export function stainless(): THREE.MeshPhysicalMaterial {
  if (!mats.has('inox')) {
    mats.set(
      'inox',
      new THREE.MeshPhysicalMaterial({ color: '#e3e6e4', metalness: 1, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.3 }),
    );
  }
  return mats.get('inox') as THREE.MeshPhysicalMaterial;
}

/** Vidro temperado: transmissão física, refração e o tom verde característico na espessura. */
export function glass(tint = '#8fc4a5', distance = 0.28, env = 0.3): THREE.MeshPhysicalMaterial {
  const key = `glass:${tint}:${distance}:${env}`;
  if (!mats.has(key)) {
    mats.set(
      key,
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        metalness: 0,
        roughness: 0.04,
        transmission: 1,
        thickness: 0.02,
        ior: 1.52,
        attenuationColor: new THREE.Color(tint),
        attenuationDistance: distance,
        specularIntensity: 0.6,
        envMapIntensity: env,
        side: THREE.DoubleSide,
      }),
    );
  }
  return mats.get(key) as THREE.MeshPhysicalMaterial;
}

export function rubber(): THREE.MeshStandardMaterial {
  if (!mats.has('rubber')) mats.set('rubber', new THREE.MeshStandardMaterial({ color: '#141615', roughness: 0.9, metalness: 0 }));
  return mats.get('rubber') as THREE.MeshStandardMaterial;
}

export function nylon(): THREE.MeshPhysicalMaterial {
  if (!mats.has('nylon')) mats.set('nylon', new THREE.MeshPhysicalMaterial({ color: '#f2f1ec', roughness: 0.32, metalness: 0, clearcoat: 0.4, sheen: 0.2 }));
  return mats.get('nylon') as THREE.MeshPhysicalMaterial;
}

/** Cromado espelhado (dobradiças e ferragens de latão cromado). */
export function chrome(): THREE.MeshPhysicalMaterial {
  if (!mats.has('chrome')) {
    mats.set(
      'chrome',
      new THREE.MeshPhysicalMaterial({ color: '#f3f5f4', metalness: 1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6 }),
    );
  }
  return mats.get('chrome') as THREE.MeshPhysicalMaterial;
}

/** Inox escovado (puxadores AISI 304). */
export function brushedSteel(): THREE.MeshPhysicalMaterial {
  if (!mats.has('inox-esc')) {
    mats.set(
      'inox-esc',
      new THREE.MeshPhysicalMaterial({
        color: '#d9dcda',
        metalness: 1,
        roughness: 0.24,
        roughnessMap: brushedTexture(),
        clearcoat: 0.3,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.4,
      }),
    );
  }
  return mats.get('inox-esc') as THREE.MeshPhysicalMaterial;
}

/** Nylon/ABS preto (tampas, buchas, capas de parafuso). */
export function blackNylon(): THREE.MeshPhysicalMaterial {
  if (!mats.has('nylon-preto')) mats.set('nylon-preto', new THREE.MeshPhysicalMaterial({ color: '#151716', roughness: 0.45, metalness: 0, clearcoat: 0.3 }));
  return mats.get('nylon-preto') as THREE.MeshPhysicalMaterial;
}
