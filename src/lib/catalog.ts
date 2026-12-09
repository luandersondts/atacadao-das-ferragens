import { findProducts, groupByFamily, listCategories, listColors, type Category } from './db';

export const PAGE_SIZE = 36;

/** Carrega tudo que a listagem do catálogo precisa a partir da URL. */
export async function loadCatalog(url: URL, active: Category | null) {
  const sp = url.searchParams;
  const q = (sp.get('q') ?? '').trim().slice(0, 80);
  const color = (sp.get('cor') ?? '').trim().slice(0, 40);
  const onlyNew = sp.get('novidades') === '1';
  const requestedPage = Math.max(1, Number.parseInt(sp.get('pagina') ?? '1', 10) || 1);

  const [categories, colors, result, all] = await Promise.all([
    listCategories({ onlyWithProducts: true }),
    listColors(),
    findProducts({
      q,
      color: color || undefined,
      onlyNew,
      categoryId: active?.id,
      limit: PAGE_SIZE,
      offset: (requestedPage - 1) * PAGE_SIZE,
    }),
    findProducts({ limit: 1 }),
  ]);

  const pageCount = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  return {
    families: groupByFamily(categories),
    colors,
    products: result.items,
    total: result.total,
    totalAll: all.total,
    page: requestedPage,
    pageCount,
    outOfRange: requestedPage > pageCount,
    q,
    color,
    onlyNew,
    isFiltered: Boolean(q || color || onlyNew),
  };
}
