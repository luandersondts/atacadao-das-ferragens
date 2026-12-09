// Interações do site público (carregado como módulo externo, sem inline JS).
import { startSmoothScroll, getLenis } from '../lib/smooth';
import { readQuote, onQuoteChange, quoteCount } from '../lib/quote';

// Rolagem suave (desativada com "reduzir movimento")
startSmoothScroll();

// Cabeçalho: vidro mais denso após rolar
const header = document.querySelector<HTMLElement>('[data-header]');
if (header) {
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

// Contador da lista de orçamento
const renderCount = () => {
  const n = quoteCount(readQuote());
  document.querySelectorAll<HTMLElement>('[data-quote-count]').forEach((el) => {
    el.textContent = String(n);
    el.hidden = n === 0;
  });
};
renderCount();
onQuoteChange(renderCount);

// Menu mobile
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const menu = document.querySelector<HTMLElement>('[data-mobile-menu]');
const label = document.querySelector<HTMLElement>('[data-menu-label]');
if (toggle && menu) {
  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    if (label) label.textContent = open ? 'Fechar menu' : 'Abrir menu';
    document.body.style.overflow = open ? 'hidden' : '';
    const l = getLenis();
    if (l) open ? l.stop() : l.start();
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  window.matchMedia('(min-width: 1080px)').addEventListener('change', (e) => e.matches && setOpen(false));
}

// Fecha o painel de WhatsApp ao clicar fora
const fab = document.querySelector<HTMLDetailsElement>('[data-wa-fab]');
if (fab) {
  document.addEventListener('click', (e) => {
    if (fab.open && !fab.contains(e.target as Node)) fab.open = false;
  });
}

// Animação discreta de entrada (apenas para elementos fora da primeira dobra)
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    if (el.getBoundingClientRect().top > window.innerHeight) {
      el.classList.add('reveal');
      io.observe(el);
    }
  });
}

// Vídeo do YouTube carregado só após o clique (privacidade + desempenho)
document.querySelectorAll<HTMLButtonElement>('[data-youtube]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.youtube!;
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    iframe.title = btn.getAttribute('aria-label') ?? 'Vídeo';
    iframe.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.className = 'video__frame';
    btn.replaceWith(iframe);
  });
});

// Troca de página lenta: após 450 ms sem a nova página, mostra os perfis se encaixando
const navLoader = document.querySelector<HTMLElement>('[data-nav-loader]');
const navText = navLoader?.querySelector<HTMLElement>('[data-nav-loader-text]');
if (navLoader && navText) {
  let timer = 0;
  const show = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      navText.textContent = 'Carregando';
      navLoader.dataset.on = '';
    }, 450);
  };
  const hide = () => {
    window.clearTimeout(timer);
    delete navLoader.dataset.on;
    navText.textContent = '';
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === location.pathname && url.search === location.search) return; // âncora na mesma página
    show();
  });
  document.addEventListener('submit', (e) => {
    const f = e.target as HTMLFormElement;
    if (!e.defaultPrevented && f.method.toLowerCase() === 'get') show();
  });
  window.addEventListener('pageshow', hide);
  window.addEventListener('pagehide', () => window.clearTimeout(timer));
}
