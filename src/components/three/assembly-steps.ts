/**
 * Montagem: porta camarão (articulada) de 4 folhas em alumínio com vidro temperado.
 * Sistema escolhido por usar, de forma coerente, todos os grupos de componentes:
 * marco (perfis superior, inferior e laterais), trilho superior e guia inferior,
 * folhas com perfis próprios e vidro, dobradiças entre folhas, roldanas no trilho,
 * pivô na primeira folha, puxador e fixação do marco.
 */

export type PartKey = 'trilhos' | 'perfis-sup' | 'perfis-inf' | 'perfis-lat' | 'vidros' | 'dobradicas' | 'roldanas' | 'puxador' | 'fixacao';

export interface PartInfo {
  label: string;
  /** indicação técnica curta */
  spec: string;
  /** categoria correspondente no catálogo */
  href: string;
  step: number;
}

export const PARTS: Record<PartKey, PartInfo> = {
  trilhos: { label: 'Trilho superior e guia', spec: '62 × 34 mm · 62 × 26 mm', href: '/produtos/linha-suprema', step: 1 },
  'perfis-lat': { label: 'Perfis laterais', spec: 'Marco 62 × 32 mm', href: '/produtos/linha-25', step: 1 },
  'perfis-sup': { label: 'Perfis superiores', spec: 'Travessa da folha 24 × 38 mm', href: '/produtos/linha-25', step: 1 },
  'perfis-inf': { label: 'Perfis inferiores', spec: 'Travessa da folha 24 × 38 mm', href: '/produtos/linha-25', step: 1 },
  vidros: { label: 'Chapas de vidro', spec: 'Temperado 8 mm · 4 folhas', href: '/produtos/vidros', step: 2 },
  dobradicas: { label: 'Dobradiças', spec: '6 un. · 2 por articulação', href: '/produtos/acessorios-para-esquadrias', step: 3 },
  roldanas: { label: 'Roldanas e pivô', spec: 'Roldana com rolamento', href: '/produtos/acessorios-para-esquadrias', step: 3 },
  puxador: { label: 'Puxador', spec: 'Arco 300 mm', href: '/produtos/puxadores', step: 4 },
  fixacao: { label: 'Fixação', spec: 'Parafuso e bucha 6 mm', href: '/produtos/ferramentas-vedacao-e-fixacao', step: 4 },
};

export const PART_KEYS = Object.keys(PARTS) as PartKey[];

export interface Step {
  at: number;
  until: number;
  title: string;
  text: string;
}

/** Janelas de progresso da rolagem (0 → 1). A etapa 0 é a vista explodida. */
export const ASSEMBLY_STEPS: Step[] = [
  { at: 0, until: 0.1, title: 'Vista explodida', text: 'Todos os componentes de uma porta camarão de 4 folhas, lado a lado.' },
  { at: 0.1, until: 0.32, title: 'Estrutura', text: 'Os perfis de alumínio se aproximam e formam o marco e as folhas.' },
  { at: 0.32, until: 0.48, title: 'Vidros', text: 'As chapas de vidro deslizam e se encaixam no canal dos perfis.' },
  { at: 0.48, until: 0.64, title: 'Ferragens', text: 'Dobradiças unem as folhas; roldanas e pivô entram no trilho.' },
  { at: 0.64, until: 0.8, title: 'Puxador e fixação', text: 'O puxador é instalado e o marco é fixado com parafuso e bucha.' },
  { at: 0.8, until: 1.01, title: 'Abertura', text: 'As folhas se dobram sobre as dobradiças enquanto as roldanas correm no trilho.' },
];

export const partsOfStep = (step: number) => PART_KEYS.filter((k) => PARTS[k].step === step);
