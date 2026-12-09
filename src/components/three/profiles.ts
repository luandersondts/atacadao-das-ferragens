/** Cortes técnicos dos perfis (mm), sem dependências: usados pelo 3D e pelos desenhos SVG. */
export type Pt = [number, number];

/** Cortes dos perfis (mm). Origem no canto inferior esquerdo. */
export const PROFILES = {
  /** Trilho inferior de janela de correr, 2 folhas: canal com duas guias. */
  trilhoInferior: [
    [0, 0], [62, 0], [62, 26], [58.5, 26], [58.5, 5], [45, 5], [45, 19], [41.5, 19], [41.5, 5],
    [20.5, 5], [20.5, 19], [17, 19], [17, 5], [3.5, 5], [3.5, 26], [0, 26],
  ] as Pt[],
  /** Trilho superior: canal profundo com duas guias longas. */
  trilhoSuperior: [
    [0, 0], [62, 0], [62, 34], [58.5, 34], [58.5, 5], [45, 5], [45, 30], [41.5, 30], [41.5, 5],
    [20.5, 5], [20.5, 30], [17, 30], [17, 5], [3.5, 5], [3.5, 34], [0, 34],
  ] as Pt[],
  /** Montante lateral (marco). */
  montante: [[0, 0], [62, 0], [62, 32], [58.5, 32], [58.5, 4], [3.5, 4], [3.5, 32], [0, 32]] as Pt[],
  /** Perfil da folha: abraça o vidro (canal de 10 mm). */
  folha: [[0, 0], [24, 0], [24, 38], [17.5, 38], [17.5, 7], [6.5, 7], [6.5, 38], [0, 38]] as Pt[],
  /** Perfil de linha decorativa (vitrine do hero): "U" com abas e nervuras. */
  vitrine: [
    [0, 0], [48, 0], [48, 6], [44, 10], [44, 36], [52, 36], [52, 42], [36, 42], [36, 36], [38, 36],
    [38, 12], [10, 12], [10, 36], [12, 36], [12, 42], [-4, 42], [-4, 36], [4, 36], [4, 10], [0, 6],
  ] as Pt[],
};
