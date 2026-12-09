// Cria (ou redefine a senha de) um usuário do painel administrativo.
//
// Uso:
//   npm run admin:create -- --email voce@empresa.com.br --name "Seu Nome" --local
//   npm run admin:create -- --email voce@empresa.com.br --name "Seu Nome" --remote
//
// A senha é pedida no terminal (não fica no histórico do shell) e só o hash PBKDF2 é gravado.
// Em automações, a senha pode vir da variável de ambiente ADMIN_PASSWORD.
import { webcrypto as crypto } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const get = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const email = get('--email')?.trim().toLowerCase();
const name = get('--name')?.trim() || 'Administrador';
const target = args.includes('--remote') ? '--remote' : '--local';

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Informe um e-mail válido: npm run admin:create -- --email voce@empresa.com.br --name "Seu Nome" [--local|--remote]');
  process.exit(1);
}

async function ask(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Não ecoa os caracteres digitados.
  rl._writeToOutput = (s) => rl.output.write(s.includes(question) ? s : '');
  const answer = await new Promise((resolve) => rl.question(question, resolve));
  rl.close();
  process.stdout.write('\n');
  return answer;
}

const fromEnv = process.env.ADMIN_PASSWORD;
const password = fromEnv ?? (await ask('Senha (mín. 10 caracteres, com letras e números): '));
if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error('Senha fraca: use pelo menos 10 caracteres, com letras e números.');
  process.exit(1);
}
if (!fromEnv && (await ask('Confirme a senha: ')) !== password) {
  console.error('As senhas não conferem.');
  process.exit(1);
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');
const iterations = 100000; // limite do PBKDF2 no runtime do Cloudflare Workers
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
const hash = `pbkdf2$${iterations}$${b64url(salt)}$${b64url(bits)}`;

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const sql = `INSERT INTO admin_users (email, name, password_hash) VALUES (${q(email)}, ${q(name)}, ${q(hash)})
ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, name = excluded.name;
DELETE FROM sessions WHERE user_id = (SELECT id FROM admin_users WHERE email = ${q(email)});`;

const dir = mkdtempSync(join(tmpdir(), 'af-admin-'));
const file = join(dir, 'admin.sql');
writeFileSync(file, sql, { mode: 0o600 });
try {
  // remoto: pelo nome do banco (o wrangler.jsonc não fixa database_id); local: pelo binding
  const db = target === '--remote' ? 'atacadao-das-ferragens' : 'DB';
  execFileSync('npx', ['wrangler', 'd1', 'execute', db, target, `--file=${file}`], { stdio: 'inherit' });
  console.log(`\nUsuário ${email} pronto (${target === '--remote' ? 'produção' : 'local'}). Acesse /admin/login.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
