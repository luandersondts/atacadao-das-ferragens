/** Produto em formato compacto, enviado às ilhas React (reduz o HTML). */
export interface MiniProduct {
  s: string; // slug
  n: string; // nome
  c: string | null; // código
  cat: string; // slug da linha
  cn: string; // nome da linha
  f: string; // família
  col: string[]; // cores
  img: string | null; // miniatura
  nw: boolean; // novidade
}

export const productHref = (p: MiniProduct) => `/produtos/${p.cat}/${p.s}`;
