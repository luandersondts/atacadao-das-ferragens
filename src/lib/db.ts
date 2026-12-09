import { env } from 'cloudflare:workers';
import { normalize } from './text';

export type Spec = { label: string; value: string };

export interface Category {
  id: number;
  slug: string;
  name: string;
  family: string;
  description: string;
  sort_order: number;
  product_count?: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  code: string | null;
  category_id: number;
  category_slug: string;
  category_name: string;
  colors: string[];
  description: string;
  specs: Spec[];
  image_url: string | null;
  is_new: boolean;
  is_active: boolean;
  sort_order: number;
  updated_at: string;
}

export interface Store {
  id: number;
  slug: string;
  name: string;
  city: string;
  state: string;
  neighborhood: string;
  address: string;
  postal_code: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours: string;
  maps_url: string;
  is_active: boolean;
  sort_order: number;
}

export interface Message {
  id: number;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  store_id: number | null;
  store_name: string | null;
  product_id: number | null;
  product_name: string | null;
  product_slug: string | null;
  category_slug: string | null;
  read_at: string | null;
  created_at: string;
}

export const db = () => env.DB;

type ProductRow = Omit<Product, 'colors' | 'specs' | 'is_new' | 'is_active'> & {
  colors: string;
  specs: string;
  is_new: number;
  is_active: number;
};

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function toProduct(row: ProductRow): Product {
  return {
    ...row,
    colors: parseJson<string[]>(row.colors, []),
    specs: parseJson<Spec[]>(row.specs, []),
    is_new: row.is_new === 1,
    is_active: row.is_active === 1,
  };
}

const PRODUCT_SELECT = `
  SELECT p.id, p.slug, p.name, p.code, p.category_id, p.colors, p.description, p.specs, p.image_url,
         p.is_new, p.is_active, p.sort_order, p.updated_at,
         c.slug AS category_slug, c.name AS category_name
  FROM products p JOIN categories c ON c.id = p.category_id`;

/* ----------------------------- Categorias ----------------------------- */

export async function listCategories(opts: { onlyWithProducts?: boolean } = {}): Promise<Category[]> {
  const { results } = await db()
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS product_count
       FROM categories c ORDER BY c.sort_order, c.name`,
    )
    .all<Category>();
  return opts.onlyWithProducts ? results.filter((c) => (c.product_count ?? 0) > 0) : results;
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  return db().prepare('SELECT * FROM categories WHERE slug = ?').bind(slug).first<Category>();
}

export async function getCategoryById(id: number): Promise<Category | null> {
  return db().prepare('SELECT * FROM categories WHERE id = ?').bind(id).first<Category>();
}

/** Agrupa categorias por família, preservando a ordem. */
export function groupByFamily(categories: Category[]): { family: string; categories: Category[] }[] {
  const map = new Map<string, Category[]>();
  for (const c of categories) {
    if (!map.has(c.family)) map.set(c.family, []);
    map.get(c.family)!.push(c);
  }
  return [...map.entries()].map(([family, cats]) => ({ family, categories: cats }));
}

/* ------------------------------ Produtos ------------------------------ */

export interface ProductQuery {
  q?: string;
  categoryId?: number;
  color?: string;
  onlyNew?: boolean;
  includeInactive?: boolean;
  limit?: number;
  offset?: number;
}

function buildProductWhere(query: ProductQuery): { where: string; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (!query.includeInactive) clauses.push('p.is_active = 1');
  if (query.categoryId) {
    clauses.push('p.category_id = ?');
    params.push(query.categoryId);
  }
  if (query.onlyNew) clauses.push('p.is_new = 1');
  if (query.color) {
    clauses.push('EXISTS (SELECT 1 FROM json_each(p.colors) WHERE lower(json_each.value) = lower(?))');
    params.push(query.color);
  }
  const terms = normalize(query.q ?? '')
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .slice(0, 8);
  for (const term of terms) {
    clauses.push("p.search_text LIKE ? ESCAPE '\\'");
    params.push(`%${term.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

export async function findProducts(query: ProductQuery = {}): Promise<{ items: Product[]; total: number }> {
  const { where, params } = buildProductWhere(query);
  const limit = Math.min(query.limit ?? 500, 500);
  const offset = Math.max(query.offset ?? 0, 0);
  const [rows, count] = await db().batch([
    db()
      .prepare(`${PRODUCT_SELECT} ${where} ORDER BY c.sort_order, p.sort_order, p.name LIMIT ? OFFSET ?`)
      .bind(...params, limit, offset),
    db().prepare(`SELECT COUNT(*) AS total FROM products p ${where}`).bind(...params),
  ]);
  const items = (rows.results as ProductRow[]).map(toProduct);
  const total = (count.results[0] as { total: number }).total;
  return { items, total };
}

export async function getProduct(categorySlug: string, productSlug: string): Promise<Product | null> {
  const row = await db()
    .prepare(`${PRODUCT_SELECT} WHERE p.slug = ? AND c.slug = ? AND p.is_active = 1`)
    .bind(productSlug, categorySlug)
    .first<ProductRow>();
  return row ? toProduct(row) : null;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const row = await db().prepare(`${PRODUCT_SELECT} WHERE p.slug = ? AND p.is_active = 1`).bind(slug).first<ProductRow>();
  return row ? toProduct(row) : null;
}

export async function getProductById(id: number): Promise<Product | null> {
  const row = await db().prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).bind(id).first<ProductRow>();
  return row ? toProduct(row) : null;
}

export async function relatedProducts(product: Product, limit = 4): Promise<Product[]> {
  const { results } = await db()
    .prepare(
      `${PRODUCT_SELECT} WHERE p.category_id = ? AND p.id != ? AND p.is_active = 1
       ORDER BY abs(p.sort_order - ?) LIMIT ?`,
    )
    .bind(product.category_id, product.id, product.sort_order, limit)
    .all<ProductRow>();
  return results.map(toProduct);
}

export async function listColors(): Promise<{ color: string; total: number }[]> {
  const { results } = await db()
    .prepare(
      `SELECT json_each.value AS color, COUNT(*) AS total
       FROM products p, json_each(p.colors) WHERE p.is_active = 1
       GROUP BY lower(json_each.value) ORDER BY total DESC`,
    )
    .all<{ color: string; total: number }>();
  return results;
}

export function productSearchText(p: { name: string; code?: string | null; colors: string[]; description: string }, categoryName: string): string {
  return normalize([p.name, p.code ?? '', categoryName, p.colors.join(' '), p.description].join(' '));
}

export async function sitemapEntries(): Promise<{ products: { slug: string; category_slug: string; updated_at: string }[]; categories: { slug: string; updated_at: string }[] }> {
  const [p, c] = await db().batch([
    db().prepare(
      `SELECT p.slug, c.slug AS category_slug, p.updated_at FROM products p JOIN categories c ON c.id = p.category_id WHERE p.is_active = 1`,
    ),
    db().prepare(
      `SELECT c.slug, c.updated_at FROM categories c WHERE EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.is_active = 1)`,
    ),
  ]);
  return {
    products: p.results as { slug: string; category_slug: string; updated_at: string }[],
    categories: c.results as { slug: string; updated_at: string }[],
  };
}

/* -------------------------------- Lojas ------------------------------- */

type StoreRow = Omit<Store, 'is_active'> & { is_active: number };
const toStore = (r: StoreRow): Store => ({ ...r, is_active: r.is_active === 1 });

export async function listStores(opts: { includeInactive?: boolean } = {}): Promise<Store[]> {
  const { results } = await db()
    .prepare(`SELECT * FROM stores ${opts.includeInactive ? '' : 'WHERE is_active = 1'} ORDER BY sort_order, name`)
    .all<StoreRow>();
  return results.map(toStore);
}

export async function getStoreById(id: number): Promise<Store | null> {
  const r = await db().prepare('SELECT * FROM stores WHERE id = ?').bind(id).first<StoreRow>();
  return r ? toStore(r) : null;
}

/* ---------------------------- Configurações --------------------------- */

export interface SiteSettings {
  company_name: string;
  legal_name: string;
  instagram_url: string;
  contact_email: string;
  maxsystem_video: string;
}

const DEFAULT_SETTINGS: SiteSettings = {
  company_name: 'Atacadão das Ferragens',
  legal_name: 'JVD Filho Comércio de Ferragens',
  instagram_url: 'https://www.instagram.com/atacadaodasferragens/',
  contact_email: '',
  maxsystem_video: 'https://youtu.be/0qUYPSzUzUg',
};

export async function getSettings(): Promise<SiteSettings> {
  const { results } = await db().prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
  const out = { ...DEFAULT_SETTINGS };
  for (const { key, value } of results) {
    if (key in out) (out as Record<string, string>)[key] = value;
  }
  return out;
}

export async function saveSettings(values: Partial<SiteSettings>): Promise<void> {
  const stmts = Object.entries(values).map(([k, v]) =>
    db().prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v ?? ''),
  );
  if (stmts.length) await db().batch(stmts);
}

/* ------------------------------ Mensagens ----------------------------- */

export async function listMessages(opts: { unreadOnly?: boolean; limit?: number; offset?: number } = {}): Promise<{ items: Message[]; total: number; unread: number }> {
  const where = opts.unreadOnly ? 'WHERE m.read_at IS NULL' : '';
  const [rows, counts] = await db().batch([
    db()
      .prepare(
        `SELECT m.*, s.name AS store_name, p.name AS product_name, p.slug AS product_slug, c.slug AS category_slug
         FROM messages m
         LEFT JOIN stores s ON s.id = m.store_id
         LEFT JOIN products p ON p.id = m.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         ${where} ORDER BY m.created_at DESC, m.id DESC LIMIT ? OFFSET ?`,
      )
      .bind(opts.limit ?? 30, opts.offset ?? 0),
    db().prepare(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN read_at IS NULL THEN 1 ELSE 0 END) AS unread FROM messages m ${where}`,
    ),
  ]);
  const c = counts.results[0] as { total: number; unread: number | null };
  return { items: rows.results as Message[], total: c.total, unread: c.unread ?? 0 };
}

export async function countUnreadMessages(): Promise<number> {
  const r = await db().prepare('SELECT COUNT(*) AS n FROM messages WHERE read_at IS NULL').first<{ n: number }>();
  return r?.n ?? 0;
}
