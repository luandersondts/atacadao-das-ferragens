// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// URL pública do site (usada em canonical, sitemap e Open Graph).
// Defina SITE_URL no ambiente de build ao trocar de domínio.
const site = process.env.SITE_URL ?? 'https://atacadaodasferragens.com.br';

export default defineConfig({
  site,
  output: 'server',
  trailingSlash: 'never',
  adapter: cloudflare({
    // As imagens do catálogo já são otimizadas (WebP) antes do deploy.
    imageService: 'passthrough',
  }),
  integrations: [react()],
  build: { format: 'file' },
  // O painel usa sessões próprias no D1; as sessões do Astro (KV) não são necessárias.
  session: false,
  security: { checkOrigin: true },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Mantém todos os scripts como arquivos externos: permite uma CSP sem 'unsafe-inline'.
      assetsInlineLimit: 0,
    },
  },
});
