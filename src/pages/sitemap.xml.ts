import type { APIRoute } from 'astro';
import { sitemapEntries } from '../lib/db';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const isoDate = (d: string) => (d ? `${d.slice(0, 10)}` : undefined);

export const GET: APIRoute = async ({ site, url }) => {
  const base = site ?? new URL(url.origin);
  const { products, categories } = await sitemapEntries();
  const entries: { loc: string; lastmod?: string; priority: string }[] = [
    { loc: '/', priority: '1.0' },
    { loc: '/produtos', priority: '0.9' },
    { loc: '/lojas', priority: '0.8' },
    { loc: '/contato', priority: '0.6' },
    { loc: '/orcamento', priority: '0.6' },
    { loc: '/politica-de-privacidade', priority: '0.2' },
    ...categories.map((c) => ({ loc: `/produtos/${c.slug}`, lastmod: isoDate(c.updated_at), priority: '0.8' })),
    ...products.map((p) => ({ loc: `/produtos/${p.category_slug}/${p.slug}`, lastmod: isoDate(p.updated_at), priority: '0.6' })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) =>
      `  <url><loc>${esc(new URL(e.loc, base).href)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}<priority>${e.priority}</priority></url>`,
  )
  .join('\n')}
</urlset>`;
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
