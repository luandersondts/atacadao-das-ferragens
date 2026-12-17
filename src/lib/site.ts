import type { Product, SiteSettings, Store } from './db';
import { formatPhone, telLink, whatsappLink } from './text';

export const SITE_TAGLINE = 'Perfis de alumínio, vidros e ferragens';
export const DEFAULT_DESCRIPTION =
  'Distribuidora de perfis de alumínio, vidros temperados, kits para box, puxadores, ferragens e acessórios para vidraçarias e serralherias. 4 lojas na Bahia: São Cristóvão (Salvador), Camaçari, Candeias e Arembepe.';

export function productUrl(p: Pick<Product, 'slug' | 'category_slug'>): string {
  return `/produtos/${p.category_slug}/${p.slug}`;
}

/** Miniatura 400×300 gerada para as imagens do catálogo; uploads usam a própria imagem. */
export function thumbUrl(url: string | null): string | null {
  if (!url) return null;
  return url.startsWith('/catalogo/') ? url.replace(/\.webp$/, '-sm.webp') : url;
}

export function storeLabel(s: Pick<Store, 'name' | 'city'>): string {
  return s.name === s.city ? s.name : `${s.name} · ${s.city}`;
}

export function storesWithWhatsapp(stores: Store[]): (Store & { wa: string })[] {
  return stores.flatMap((s) => {
    const wa = whatsappLink(s.whatsapp);
    return wa ? [{ ...s, wa }] : [];
  });
}

export function mapsLink(s: Store): string | null {
  if (s.maps_url) return s.maps_url;
  if (!s.address) return null;
  // pontos de referência entre parênteses ajudam quem lê, mas atrapalham a busca no mapa
  const street = s.address.replace(/\s*\([^)]*\)/g, '').trim();
  const q = [street, s.neighborhood, s.city, s.state, s.postal_code].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function fullAddress(s: Store): string {
  return [s.address, s.neighborhood && s.neighborhood !== s.city ? s.neighborhood : '', `${s.city} – ${s.state}`, s.postal_code ? `CEP ${s.postal_code}` : '']
    .filter(Boolean)
    .join(', ');
}

export function instagramHandle(settings: SiteSettings): string | null {
  const m = settings.instagram_url.match(/instagram\.com\/([A-Za-z0-9._]+)/);
  return m ? `@${m[1]}` : null;
}

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/**
 * Coordenadas aproximadas (centro do bairro/cidade) das unidades cadastradas no seed.
 * Usadas apenas na apresentação visual das unidades; o endereço real vem do painel.
 */
export const STORE_COORDS: Record<string, { lat: number; lng: number }> = {
  'sao-cristovao': { lat: -12.9056, lng: -38.3357 },
  camacari: { lat: -12.6996, lng: -38.3263 },
  candeias: { lat: -12.6716, lng: -38.5472 },
  arembepe: { lat: -12.7612, lng: -38.1806 },
};

export function formatCoord(lat: number, lng: number): string {
  const f = (v: number, pos: string, neg: string) => {
    const a = Math.abs(v);
    const d = Math.floor(a);
    const m = Math.round((a - d) * 60);
    return `${d}°${String(m).padStart(2, '0')}′${v < 0 ? neg : pos}`;
  };
  return `${f(lat, 'N', 'S')} ${f(lng, 'L', 'O')}`;
}

/** Dados de unidade serializáveis para as ilhas React (sem e-mail e campos internos). */
export function toStoreView(s: Store) {
  const wa = whatsappLink(s.whatsapp);
  const c = STORE_COORDS[s.slug] ?? null;
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    city: s.city,
    state: s.state,
    neighborhood: s.neighborhood,
    address: s.address ? fullAddress(s) : '',
    hours: s.hours,
    phone: s.phone ? formatPhone(s.phone) : null,
    tel: telLink(s.phone),
    wa,
    waDigits: wa ? wa.replace('https://wa.me/', '') : null,
    maps: mapsLink(s),
    coords: c,
    coordLabel: c ? formatCoord(c.lat, c.lng) : null,
  };
}
