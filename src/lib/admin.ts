import { env } from 'cloudflare:workers';
import { db, getCategoryById, productSearchText } from './db';
import { slugify } from './text';
import { randomToken } from './security';
import { fieldErrors, productSchema, str, type ProductInput } from './validation';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Mensagens de feedback exibidas após redirecionamentos (?ok=codigo). */
export const NOTICES: Record<string, string> = {
  salvo: 'Alterações salvas.',
  criado: 'Cadastro criado com sucesso.',
  excluido: 'Item excluído.',
  senha: 'Senha alterada. As outras sessões foram encerradas.',
  lida: 'Mensagem marcada como lida.',
  naolida: 'Mensagem marcada como não lida.',
};

export function noticeFrom(url: URL): string | null {
  const key = url.searchParams.get('ok');
  return key ? (NOTICES[key] ?? null) : null;
}

/** Detecta o tipo real da imagem pelos primeiros bytes (não confia no nome/MIME enviado). */
export function sniffImage(bytes: Uint8Array): { ext: 'webp' | 'jpg' | 'png'; type: string } | null {
  if (bytes.length > 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50)
    return { ext: 'webp', type: 'image/webp' };
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', type: 'image/png' };
  return null;
}

/** Salva a imagem enviada no R2 e retorna a URL pública (/media/...). */
export async function storeUploadedImage(file: File): Promise<{ url?: string; error?: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { error: 'A imagem deve ter no máximo 5 MB.' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { error: 'Formato de imagem não suportado. Use JPG, PNG ou WebP.' };
  const key = `products/${randomToken(12)}.${kind.ext}`;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: kind.type, cacheControl: 'public, max-age=31536000, immutable' } });
  return { url: `/media/${key}` };
}

/** Remove do R2 uma imagem enviada pelo painel (imagens do catálogo original não são apagadas). */
export async function deleteStoredImage(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith('/media/products/')) return;
  try {
    await env.MEDIA.delete(url.replace(/^\/media\//, ''));
  } catch (err) {
    console.error('Falha ao remover imagem do R2', err);
  }
}

export function parseColors(fd: FormData): string[] {
  const picked = fd.getAll('colors').map(String);
  const extra = str(fd, 'colors_extra')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => c.charAt(0).toUpperCase() + c.slice(1));
  const seen = new Set<string>();
  return [...picked, ...extra].filter((c) => {
    const k = c.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function parseSpecs(fd: FormData): { label: string; value: string }[] {
  const labels = fd.getAll('spec_label').map(String);
  const values = fd.getAll('spec_value').map(String);
  return labels
    .map((label, i) => ({ label: label.trim(), value: (values[i] ?? '').trim() }))
    .filter((s) => s.label && s.value);
}

export type ProductFormValues = ProductInput & { id?: number };

export function readProductForm(fd: FormData) {
  const raw = {
    name: str(fd, 'name'),
    slug: str(fd, 'slug').trim().toLowerCase(),
    code: str(fd, 'code'),
    category_id: str(fd, 'category_id'),
    colors: parseColors(fd),
    description: str(fd, 'description'),
    specs: parseSpecs(fd),
    image_url: str(fd, 'image_url'),
    is_new: fd.get('is_new') === 'on',
    is_active: fd.get('is_active') === 'on',
    sort_order: str(fd, 'sort_order') || '0',
  };
  const parsed = productSchema.safeParse(raw);
  return parsed.success
    ? { ok: true as const, data: parsed.data, raw }
    : { ok: false as const, errors: fieldErrors(parsed.error), raw };
}

async function uniqueSlug(base: string, excludeId?: number): Promise<string> {
  const root = slugify(base) || 'produto';
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const row = await db().prepare('SELECT id FROM products WHERE slug = ?').bind(candidate).first<{ id: number }>();
    if (!row || row.id === excludeId) return candidate;
  }
  return `${root}-${randomToken(4).toLowerCase()}`;
}

/** Cria ou atualiza um produto. Retorna o id. */
export async function saveProduct(data: ProductInput, id?: number): Promise<{ id?: number; errors?: Record<string, string> }> {
  const category = await getCategoryById(data.category_id);
  if (!category) return { errors: { category_id: 'Categoria inválida.' } };

  let slug: string;
  if (data.slug) {
    const clash = await db().prepare('SELECT id FROM products WHERE slug = ?').bind(data.slug).first<{ id: number }>();
    if (clash && clash.id !== id) return { errors: { slug: 'Já existe um produto com este endereço (slug).' } };
    slug = data.slug;
  } else {
    slug = await uniqueSlug(data.name, id);
  }

  const values = [
    slug,
    data.name,
    data.code || null,
    data.category_id,
    JSON.stringify(data.colors),
    data.description,
    JSON.stringify(data.specs),
    data.image_url || null,
    data.is_new ? 1 : 0,
    data.is_active ? 1 : 0,
    data.sort_order,
    productSearchText(data, category.name),
  ];

  if (id) {
    await db()
      .prepare(
        `UPDATE products SET slug = ?, name = ?, code = ?, category_id = ?, colors = ?, description = ?, specs = ?, image_url = ?,
         is_new = ?, is_active = ?, sort_order = ?, search_text = ?, updated_at = datetime('now') WHERE id = ?`,
      )
      .bind(...values, id)
      .run();
    return { id };
  }
  const row = await db()
    .prepare(
      `INSERT INTO products (slug, name, code, category_id, colors, description, specs, image_url, is_new, is_active, sort_order, search_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .bind(...values)
    .first<{ id: number }>();
  return { id: row?.id };
}

/** Atualiza o texto de busca de todos os produtos de uma categoria (após renomeá-la). */
export async function reindexCategory(categoryId: number): Promise<void> {
  const category = await getCategoryById(categoryId);
  if (!category) return;
  const { results } = await db()
    .prepare('SELECT id, name, code, colors, description FROM products WHERE category_id = ?')
    .bind(categoryId)
    .all<{ id: number; name: string; code: string | null; colors: string; description: string }>();
  const stmts = results.map((p) =>
    db()
      .prepare('UPDATE products SET search_text = ? WHERE id = ?')
      .bind(productSearchText({ ...p, colors: JSON.parse(p.colors) as string[] }, category.name), p.id),
  );
  for (let i = 0; i < stmts.length; i += 50) await db().batch(stmts.slice(i, i + 50));
}
