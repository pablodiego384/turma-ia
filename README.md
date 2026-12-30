# Turma IA — Criador de Historinhas (app standalone vendável)

IA que cria historinhas animadas com **personagens travados** (não mudam de cena), roteiro cena por cena, prompts de vídeo, geração de vídeo por motor externo, legenda, comentário fixado, capa, créditos, plano Pro e códigos de ativação para você vender o acesso.

> **Sem promessa de ilimitado:** cada vídeo de cena consome créditos do motor externo. Sem chave do motor, o app roda em **modo demonstração** (roteiro/prompt/legenda funcionam; o vídeo é uma prévia animada claramente marcada).

## O que funciona sem chave
- Landing de venda, cadastro/login, turma travada editável
- Criar episódio: roteiro local cena por cena, falas em pt-BR, gancho e cliffhanger
- Prompt de vídeo por cena com estilo 2D fixo + trava de todos os personagens + bloco negativo idênticos
- Checklist "sem erros", legenda com 5 hashtags, comentário fixado, capa, ideias de próximos episódios
- Planos, carteira de créditos, códigos de ativação, painel do dono, textos de divulgação
- Gerar vídeo em **modo demonstração** (prévia animada marcada como demonstração)

## O que precisa da chave
- **Vídeo real**: chave do motor externo (Kling AI por padrão) com créditos no motor.
- **Roteiro por IA de texto** (opcional): chave de API compatível com OpenAI. Sem ela, usa o gerador local estruturado.

A chave fica **só no backend** (variável de ambiente). Nunca é exposta no navegador.

---

## Rodar no seu computador (teste)
Pré-requisito: Node.js 18+ (nodejs.org).

```bash
cd ia-historinhas-app
cp .env.example .env   # edite o .env: ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET
npm start
```
Abra http://localhost:3000 — entre com o e-mail/senha do dono que você colocou no `.env`. Você já entra como admin/Pro e vê a aba **Vender**.

Não tem dependências para instalar: é Node puro.

## Publicar (grátis/barato) — passo a passo pelo celular
### Opção A: Render (mais simples)
1. Crie conta em render.com e um repositório no GitHub com esta pasta (ou use "Manual Deploy" enviando o ZIP descompactado para um repositório).
2. No Render: **New → Web Service**, conecte o repositório.
3. Build Command: *(deixe vazio)* · Start Command: `npm start`
4. Em **Environment**, adicione as variáveis do `.env.example` com seus valores (principalmente `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET` e `KLING_API_KEY` quando tiver).
5. Deploy. O Render te dá um link `https://seu-app.onrender.com` — é esse link que você anuncia.
6. Atenção: no plano grátis o disco pode apagar ao reiniciar. Para não perder clientes/créditos, use um plano com **Persistent Disk** e aponte `DATA_DIR` para ele, ou migre o banco (a camada é simples: `loadDb/saveDb` em `server.js`).

### Opção B: Railway
1. railway.app → **New Project → Deploy from GitHub repo**.
2. Start Command: `npm start`. Adicione as variáveis em **Variables**. Gere o domínio em **Settings → Networking**.

### Opção C: VPS barata
```bash
git clone <seu-repositorio> && cd ia-historinhas-app
cp .env.example .env && nano .env
npm start   # ou use pm2: npx pm2 start server.js
```
Coloque um proxy HTTPS (Caddy/Nginx) na frente.

## Onde colocar a chave do motor de vídeo (Kling)
1. Crie conta no Kling AI e assine um plano com créditos de API.
2. Gere a chave de API no painel do Kling.
3. Cole em `KLING_API_KEY` nas variáveis de ambiente da hospedagem (nunca no código, nunca no frontend).
4. Se o seu plano usar outro endereço/modelo, ajuste `KLING_API_BASE` e `KLING_MODEL`.
5. Reinicie o app. O aviso de "modo demonstração" some e os vídeos passam a ser reais, consumindo créditos do seu plano no motor.

O adaptador fica em `klingGenerate()` no `server.js` (cria a tarefa text-to-video 9:16 e aguarda o resultado). Para trocar de motor (Pika, Runway etc.), reescreva só essa função mantendo o retorno: a URL do vídeo pronto.

## Como vender
1. Entre como dono → aba **Vender**: ajuste nome, preços, link de checkout e WhatsApp.
2. Gere **códigos de ativação** (créditos e/ou dias de Pro).
3. Anuncie com os textos prontos da aba Vender (post, story, WhatsApp).
4. Cliente paga via Pix/checkout → você entrega um código → ele resgata em **Planos → Tenho um código**.
5. Também dá para liberar créditos/Pro direto na conta do cliente pela lista de clientes.

## Custos que você precisa saber
- Hospedagem: grátis no início (Render/Railway) ou poucos dólares/mês.
- Motor de vídeo: plano mensal com créditos (ex.: Kling a partir de ~US$ 8,80/mês na época da criação deste app — confira o preço atual). Cada vídeo de cliente consome do seu plano: precifique créditos/Pro acima do seu custo.
- IA de texto (opcional): centavos por roteiro, se usar.

## Estrutura
```
server.js          backend completo (auth, créditos, códigos, roteiro, motor de vídeo)
public/index.html  página
public/style.css   visual (desenho animado premium, celular primeiro)
public/app.js      interface (landing, app, painel do dono)
data/db.json       banco JSON (criado ao rodar; faça backup)
.env.example       variáveis de ambiente
```

## Segurança
- Senhas com hash (scrypt), sessão em cookie HttpOnly assinado.
- Chaves de API só no backend.
- Troque `ADMIN_PASSWORD` e `SESSION_SECRET` antes de publicar. Faça backup de `data/db.json`.
