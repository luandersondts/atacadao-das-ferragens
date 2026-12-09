// Garante que o bucket R2 de imagens exista antes do deploy.
// O wrangler cria o banco D1 sozinho, mas nem sempre cria o bucket R2;
// sem ele o deploy falha com "R2 bucket ... not found [code: 10085]".
// Uso: node scripts/ensure-r2.mjs  (roda dentro de `npm run cf:deploy`)
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
const bucket = config.match(/"bucket_name"\s*:\s*"([^"]+)"/)?.[1];
if (!bucket) {
  console.error('ensure-r2: bucket_name não encontrado em wrangler.jsonc');
  process.exit(1);
}

const wrangler = (...args) =>
  spawnSync('npx', ['wrangler', 'r2', 'bucket', ...args], { encoding: 'utf8', shell: process.platform === 'win32' });

const info = wrangler('info', bucket);
if (info.status === 0) {
  console.log(`✓ Bucket R2 "${bucket}" já existe.`);
  process.exit(0);
}

console.log(`Bucket R2 "${bucket}" não encontrado. Criando...`);
const created = wrangler('create', bucket);
if (created.status === 0) {
  console.log(`✓ Bucket R2 "${bucket}" criado.`);
  process.exit(0);
}

const output = `${created.stdout}\n${created.stderr}`;
console.error(output.trim());
if (/10042|enable R2|not (been )?enabled|purchase/i.test(output)) {
  console.error(`
✘ O R2 ainda não está ativado nesta conta da Cloudflare.
  Ative uma vez em: painel da Cloudflare → R2 Object Storage → "Ativar R2"
  (o plano gratuito inclui 10 GB). Depois rode o build novamente.`);
} else if (/authentication|permission|10000|unauthorized|forbidden|API_TOKEN/i.test(output)) {
  console.error(`
✘ O token usado no build não tem permissão para criar buckets R2.
  Crie o bucket manualmente: painel da Cloudflare → R2 Object Storage →
  "Criar bucket" com o nome "${bucket}". Depois rode o build novamente.`);
} else {
  console.error(`
✘ Não foi possível criar o bucket R2 "${bucket}".
  Crie manualmente no painel da Cloudflare (R2 Object Storage → "Criar bucket")
  com esse nome exato e rode o build novamente.`);
}
process.exit(1);
