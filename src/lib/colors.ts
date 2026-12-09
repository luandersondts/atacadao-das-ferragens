/** Amostras de cor exibidas nos chips de acabamento. Cores desconhecidas usam o tom neutro. */
const SWATCHES: Record<string, string> = {
  branco: '#ffffff',
  preto: '#1c1c1c',
  'preto fosco': '#2e2e2e',
  black: '#141414',
  amadeirado: '#8a5a33',
  fosco: '#b9b6ae',
  cromado: 'linear-gradient(135deg,#f4f6f8 0%,#aeb4ba 45%,#eef1f3 60%,#8f969d 100%)',
  'aço polido': 'linear-gradient(135deg,#eceff1 0%,#9ea5ab 50%,#e3e6e8 100%)',
  inox: 'linear-gradient(135deg,#eceff1 0%,#9ea5ab 50%,#e3e6e8 100%)',
  incolor: 'linear-gradient(135deg,rgba(220,240,236,.9),rgba(255,255,255,.4))',
  cristal: 'linear-gradient(135deg,rgba(220,240,236,.9),rgba(255,255,255,.4))',
  ouro: 'linear-gradient(135deg,#f3d27a 0%,#b8892d 55%,#f0cf73 100%)',
  dourado: 'linear-gradient(135deg,#f3d27a 0%,#b8892d 55%,#f0cf73 100%)',
  'rosé': 'linear-gradient(135deg,#f2c6b6 0%,#b97a6a 55%,#efc0ae 100%)',
  brilhante: 'linear-gradient(135deg,#ffffff 0%,#d9dcdf 50%,#ffffff 100%)',
  grafite: '#4a4e52',
  cinza: '#8b8f92',
  champanhe: '#d9c69e',
  esmeralda: '#2f8a5b',
  'fumê': '#5d5650',
  verde: '#3f8f5f',
  natural: '#c9c6bd',
  bronze: '#8c6239',
};

export function swatch(color: string): string {
  return SWATCHES[color.trim().toLowerCase()] ?? '#c8ccc9';
}

export const KNOWN_COLORS = [
  'Branco', 'Preto', 'Preto fosco', 'Amadeirado', 'Fosco', 'Cromado', 'Incolor', 'Dourado', 'Ouro', 'Rosé',
  'Black', 'Brilhante', 'Grafite', 'Cinza', 'Champanhe', 'Esmeralda', 'Cristal', 'Fumê', 'Aço polido', 'Natural', 'Bronze', 'Inox',
];
