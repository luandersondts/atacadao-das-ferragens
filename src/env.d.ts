/// <reference types="astro/client" />

declare namespace Cloudflare {
  interface Env {
    /** Chave secreta do Turnstile (wrangler secret put TURNSTILE_SECRET_KEY). Opcional. */
    TURNSTILE_SECRET_KEY?: string;
  }
}

declare namespace App {
  interface Locals {
    /** Usuário autenticado do painel (definido pelo middleware em rotas /admin). */
    user?: import('./lib/auth').SessionUser;
  }
}
