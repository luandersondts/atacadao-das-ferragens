// Gera seed/seed.sql a partir de seed/catalogo.json (categorias, produtos, lojas e configurações).
// Uso: npm run seed:sql   (executado automaticamente por db:seed:local / db:seed:remote)
import { readFileSync, writeFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../seed/catalogo.json', import.meta.url), 'utf8'));

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Idempotente: usa INSERT OR IGNORE (chave = slug), então rodar de novo não apaga
// nem sobrescreve o que foi editado no painel; apenas adiciona itens que faltam.
const lines = ['-- Gerado por scripts/build-seed-sql.mjs — não edite à mão.'];

data.categories.forEach((c, i) => {
  lines.push(
    `INSERT OR IGNORE INTO categories (slug, name, family, description, sort_order) VALUES (${q(c.slug)}, ${q(c.name)}, ${q(c.family)}, ${q(c.description)}, ${i + 1});`,
  );
});

data.products.forEach((p, i) => {
  const category = data.categories.find((c) => c.slug === p.category);
  const search = norm([p.name, p.code ?? '', category?.name ?? '', p.colors.join(' '), p.description].join(' '));
  lines.push(
    `INSERT OR IGNORE INTO products (slug, name, code, category_id, colors, description, specs, image_url, is_new, sort_order, search_text) VALUES (${q(p.slug)}, ${q(p.name)}, ${q(p.code)}, (SELECT id FROM categories WHERE slug = ${q(p.category)}), ${q(JSON.stringify(p.colors))}, ${q(p.description)}, ${q(JSON.stringify(p.specs))}, ${q(p.image)}, ${p.is_new ? 1 : 0}, ${i + 1}, ${q(search)});`,
  );
});

// Lojas: endereço, telefone (o mesmo número para ligação e WhatsApp) e horário; tudo editável no painel (/admin/lojas).
// (bancos já existentes recebem esses dados pelas migrações 0002 a 0004)
const HOURS = 'Das 7h30 às 17h30';
const stores = [
  ['sao-cristovao', 'São Cristóvão', 'Salvador', 'São Cristóvão', 'R. São Jorge, 08', '41500-080', 'https://www.google.com/maps?cid=2247495499198127317', '(71) 98744-3223'],
  ['camacari', 'Camaçari', 'Camaçari', 'Nova Vitória', 'R. dos Vencedores, 168 (Posto BR, ao lado do Espaço 2000)', '42800-970', '', '(71) 99217-1018'],
  ['candeias', 'Candeias', 'Candeias', 'Nova Brasília', 'Rua B, S/N', '43810-200', '', '(71) 99151-1441'],
  ['arembepe', 'Arembepe', 'Camaçari', 'Arembepe', 'Rua das Alfazemas, Quadra B, Lote 4', '', '', '(71) 98165-4545'],
];
stores.forEach(([slug, name, city, hood, address, cep, maps, tel], i) => {
  lines.push(
    `INSERT OR IGNORE INTO stores (slug, name, city, neighborhood, address, postal_code, maps_url, phone, whatsapp, hours, sort_order) VALUES (${q(slug)}, ${q(name)}, ${q(city)}, ${q(hood)}, ${q(address)}, ${q(cep)}, ${q(maps)}, ${q(tel)}, ${q(tel)}, ${q(HOURS)}, ${i + 1});`,
  );
});

const settings = {
  company_name: 'Atacadão das Ferragens',
  legal_name: 'JVD Filho Comércio de Ferragens',
  instagram_url: 'https://www.instagram.com/atacadaodasferragens/',
  contact_email: '',
  maxsystem_video: 'https://youtu.be/0qUYPSzUzUg',
};
for (const [k, v] of Object.entries(settings)) {
  lines.push(`INSERT OR IGNORE INTO settings (key, value) VALUES (${q(k)}, ${q(v)});`);
}

writeFileSync(new URL('../seed/seed.sql', import.meta.url), lines.join('\n') + '\n');
console.log(`seed/seed.sql: ${data.categories.length} categorias, ${data.products.length} produtos, ${stores.length} lojas.`);
