# Atacadão das Ferragens — site e painel

Site institucional com catálogo de produtos da **JVD Filho Comércio de Ferragens (Atacadão das Ferragens)**, distribuidora de perfis de alumínio, vidros, kits, ferragens e acessórios na Bahia.

- **Site público:** home interativa, catálogo com busca e filtros, páginas de produto, unidades, orçamento, contato e política de privacidade.
- **Painel administrativo (`/admin`):** produtos (com upload de imagem), categorias, lojas, mensagens recebidas e configurações.
- **Hospedagem:** Cloudflare Workers + D1 (banco) + R2 (imagens enviadas pelo painel).

Não há venda online. O site gera contato por formulário e por WhatsApp de cada loja. O visitante pode montar uma **lista de orçamento** (guardada só no navegador) e enviá-la pronta para o WhatsApp da unidade escolhida; enquanto nenhuma unidade tiver WhatsApp cadastrado, a lista segue pelo formulário de contato.

### Identidade visual: Industrial Glass

Verde institucional, grafite, preto, alumínio escovado e vidro. Tipografia Archivo (títulos), IBM Plex Sans (texto), IBM Plex Mono (rótulos técnicos) e Cinzel (marca). A home tem:

1. Cabeçalho translúcido
2. Hero cinematográfica com porta de vidro, dobradiças, perfis, puxador e roldana em 3D (paralaxe e reflexos seguem o cursor)
3. Categorias editoriais: seis painéis com produto protagonista em 3D (vidros, alumínios, ferragens, puxadores, roldanas, acessórios), num único canvas
4. Todas as linhas em um trilho de folhas de correr
5. Montagem de uma porta camarão de 4 folhas controlada pela rolagem (vista explodida → estrutura → vidros → ferragens → puxador → abertura)
6. Catálogo com busca e filtros
7. Diferenciais com desenho técnico de perfil
8. Unidades com plotagem por coordenadas
9. Orçamento pelo WhatsApp
10. Rodapé industrial

### Transições inspiradas em esquadrias

- **Abertura:** na primeira página da sessão, duas portas de vidro de correr (perfis de alumínio, puxadores de inox, trilhos e roldanas) se afastam e revelam o site. É 100% CSS, dispara por uma classe aplicada no `<head>` e não se repete nas trocas de página (`sessionStorage`).
- **Troca de página:** View Transitions entre documentos; a nova página abre do centro para as laterais, acompanhada por dois montantes de alumínio. Navegadores sem suporte trocam de página normalmente.
- **Menus:** o menu de produtos abre como uma janela de tombar (com nós de dobradiça), o menu do celular cai na dobradiça superior e o painel do WhatsApp gira como uma folha presa pela lateral.
- **Galerias:** a linha escolhida entra correndo no trilho na direção da navegação, e uma folha de vidro desliza sobre a foto revelando o produto.
- **Carregamento:** perfis de alumínio que se encaixam formando um quadro (botões, cenas 3D e trocas de página lentas).

Tudo respeita **movimento reduzido**: sem abertura, sem animação de troca e com indicadores estáticos.

O 3D é carregado só depois que a página fica ociosa e apenas quando há WebGL. Com **movimento reduzido**, sem WebGL ou com economia de dados, o site mostra versões estáticas, e todo o conteúdo continua no HTML (funciona sem JavaScript).

---

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | [Astro 7](https://astro.build) em modo servidor (SSR) |
| Hospedagem | Cloudflare Workers (`@astrojs/cloudflare`) |
| Banco de dados | Cloudflare D1 (SQLite) |
| Arquivos | Cloudflare R2 (imagens enviadas pelo painel) |
| Interface interativa | React 19 (ilhas Astro), Tailwind CSS 4, Motion, Lucide |
| 3D | Three.js, React Three Fiber, drei |
| Animação de rolagem | GSAP + ScrollTrigger, Lenis |
| Validação | Zod (no servidor) |
| Antispam (opcional) | Cloudflare Turnstile |

O catálogo inicial (286 produtos em 21 linhas) foi extraído do PDF da empresa. Os dados ficam em `seed/catalogo.json` e as imagens em `public/catalogo/`.

---

## Estrutura

```
migrations/          Esquema do banco (D1)
seed/catalogo.json   Catálogo inicial (categorias e produtos)
scripts/             Gerador do seed e criação de administrador
public/catalogo/     Imagens dos produtos (800x600 e miniaturas 400x300)
src/
  components/        Componentes visuais (cabeçalho, cards, catálogo, formulários, logo)
    home/            Seções interativas da home e orçamento (React)
    three/           Cenas e peças 3D: perfis extrudados de cortes em mm, vidro, roldanas
  layouts/           Layout do site e do painel
  lib/               Banco, autenticação, segurança, validação, utilidades
  middleware.ts      Proteção do /admin e cabeçalhos de segurança
  pages/             Rotas do site, do painel e da API
  scripts/           JavaScript do navegador (menu, formulário, painel)
  styles/            main.css (camadas Tailwind), global.css (tokens e base), home.css (seções)
public/brand/        Selo oficial em SVG; favicons, ícones e og-image ficam em public/
```

---

## Rodando localmente

Requisitos: Node.js 22.23.4 ou superior.

```bash
npm install
```

Crie o banco local e carregue o catálogo:

```bash
npm run db:setup:local
```

Crie um administrador local (a senha é pedida no terminal):

```bash
npm run admin:create -- --email voce@exemplo.com --name "Seu Nome" --local
```

Inicie o servidor de desenvolvimento em http://localhost:4321:

```bash
npm run dev
```

Para testar o build final no runtime do Cloudflare, em http://localhost:8787:

```bash
npm run preview
```

Verificação de tipos:

```bash
npm run check
```

---

## Publicando na Cloudflare

### Pelo painel da Cloudflare (Workers Builds, ligado ao GitHub)

Em **Workers e Pages → atacadao-das-ferragens → Configurações → Build**:

| Campo | Valor |
| --- | --- |
| Comando da build | `npm run build` |
| Comando de implantação | `npm run cf:deploy` |
| Diretório raiz | `/` |

O `cf:deploy` confere (e cria, se faltar) o bucket R2 `atacadao-das-ferragens-media`, publica o Worker e depois cria as tabelas e carrega o catálogo. No primeiro deploy o wrangler **cria sozinho** o banco D1 `atacadao-das-ferragens` (o `wrangler.jsonc` traz só os nomes, sem `database_id`). Se a criação do bucket falhar, o log diz o motivo: em geral, o R2 ainda não foi ativado na conta (painel → R2 Object Storage → ativar; o plano gratuito inclui 10 GB). As migrações e o catálogo são idempotentes: rodam a cada deploy sem apagar nada do que foi editado no painel.

Se o domínio não for `atacadaodasferragens.com.br`, crie a variável de build `SITE_URL` com o endereço do site (ex.: `https://atacadao-das-ferragens.SEU-USUARIO.workers.dev`).

Depois do primeiro deploy, crie o administrador (passo 1 abaixo).

### Pela linha de comando

```bash
npx wrangler login
```

```bash
npm run build && npm run cf:deploy
```

### 1. Criar o administrador

```bash
npm run admin:create -- --email voce@exemplo.com --name "Seu Nome" --remote
```

A senha precisa ter pelo menos 10 caracteres, com letras e números. Rodar o comando de novo com o mesmo e-mail redefine a senha e encerra as sessões abertas desse usuário.

### 2. Publicar manualmente (opcional)

Se o domínio for diferente de `atacadaodasferragens.com.br`, informe-o no build. Ele é usado em links canônicos, no sitemap e nas imagens de compartilhamento:

```bash
SITE_URL=https://seudominio.com.br npm run deploy
```

Com o domínio padrão:

```bash
npm run deploy
```

Depois, em **Cloudflare → Workers & Pages → atacadao-das-ferragens → Settings → Domains & Routes**, conecte o domínio próprio.

### 3. (Opcional) Ativar o Turnstile no formulário de contato

1. Crie um widget em **Cloudflare → Turnstile** para o seu domínio.
2. Coloque a *site key* (pública) em `vars.TURNSTILE_SITE_KEY` no `wrangler.jsonc`.
3. Cadastre a *secret key* como segredo. Ela nunca vai para o código:

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

4. Publique de novo com `npm run deploy`.

Sem o Turnstile, o formulário continua protegido por campo-isca (honeypot), limite de 5 envios por hora por visitante e validação no servidor.

---

## Primeiros passos no painel

Acesse `https://seudominio.com.br/admin` e entre com o administrador criado.

1. **Lojas:** as 4 lojas (São Cristóvão, Camaçari, Candeias e Arembepe) já estão cadastradas, ainda sem endereço e contato. Em cada uma, preencha:
   - endereço, bairro e CEP;
   - telefone e **WhatsApp** (com DDD);
   - horário de funcionamento;
   - link do Google Maps (opcional; sem ele, o site gera o link a partir do endereço).

   Quando uma loja ganha WhatsApp, aparecem automaticamente o botão flutuante do site e os botões "Consultar pelo WhatsApp" nas páginas de produto, com o nome, o código e a cor do produto já escritos na mensagem. Até lá, o site mostra "Endereço completo em breve" e direciona para o formulário de contato.

2. **Configurações:** confira o nome da empresa, o Instagram e o link do vídeo do Max System. Preencha o e-mail de contato, se houver, para ele aparecer no site.

3. **Produtos:** edite textos, cores, medidas e imagens; marque **Novidade**; desative um produto para escondê-lo do site sem apagá-lo. As imagens enviadas são reduzidas no navegador e guardadas no R2.

4. **Mensagens:** os contatos do formulário chegam aqui, com atalhos para responder por WhatsApp, telefone ou e-mail. Novas mensagens aparecem com um contador no menu.

---

## Segurança

- **Senhas** com PBKDF2-SHA256 (100 mil iterações, sal aleatório) e comparação em tempo constante.
- **Sessões** guardadas no D1 apenas como hash SHA-256 do token. O cookie é `HttpOnly`, `Secure` e `SameSite=Strict`, vale 12 horas e é invalidado ao sair. Trocar a senha encerra as demais sessões abertas.
- **Login** com limite de tentativas por visitante e por e-mail, sem revelar se o e-mail existe.
- **CSRF:** formulários vindos de outra origem são recusados (`checkOrigin`), e o cookie usa `SameSite=Strict`.
- **Validação no servidor** com Zod em todos os formulários. Uploads são conferidos pelo conteúdo do arquivo (WebP, JPEG ou PNG), com no máximo 5 MB.
- **Cabeçalhos:** Content-Security-Policy sem `unsafe-inline` para scripts (os scripts inline das ilhas são liberados um a um por hash SHA-256, calculado no middleware), HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`. O painel não é indexado nem guardado em cache.
- **Segredos** ficam como *secrets* do Cloudflare. Nenhuma chave privada vai para o navegador.
- **Privacidade:** o IP de quem envia mensagem é guardado apenas como hash, usado para o limite de envios.

---

## SEO

- URLs amigáveis: `/produtos/{linha}/{produto}`. Se um produto mudar de linha, o endereço antigo redireciona (301) para o novo.
- Título, descrição, link canônico, Open Graph e Twitter Cards em todas as páginas.
- Dados estruturados (JSON-LD): Organization, HardwareStore (unidades), Product, BreadcrumbList e CollectionPage.
- `sitemap.xml` e `robots.txt` gerados a partir do banco. Páginas de busca e filtros ficam fora do índice.
- Imagens em WebP com dimensões declaradas, miniaturas nas listagens e carregamento sob demanda.

---

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run preview` | Build e execução local no runtime do Cloudflare |
| `npm run check` | Verificação de tipos |
| `npm run db:setup:local` | Cria e popula o banco local |
| `npm run db:migrate:remote` | Aplica migrações no D1 de produção |
| `npm run db:seed:remote` | Carrega o catálogo inicial em produção |
| `npm run admin:create -- --email … --name … --local\|--remote` | Cria ou redefine um administrador |
| `npm run deploy` | Build e publicação na Cloudflare |
| `npm run cf:deploy` | Publica, aplica as migrações e carrega o catálogo (comando de implantação da Cloudflare) |
