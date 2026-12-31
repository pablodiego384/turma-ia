'use strict';
/* IA Historinhas — app standalone vendável. Node puro, sem dependências.
   Motor de vídeo externo (Kling) chamado só pelo backend; chave nunca vai ao frontend.
   Sem chave: modo demonstração claramente avisado. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

// ---------- .env simples ----------
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || './data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SECRET = process.env.SESSION_SECRET || 'dev-secret-troque-em-producao';
const KLING_KEY = process.env.KLING_API_KEY || '';
const KLING_BASE = (process.env.KLING_API_BASE || 'https://api.klingai.com').replace(/\/$/, '');
const KLING_MODEL = process.env.KLING_MODEL || 'kling-v1';
const EVOLINK_KEY = process.env.EVOLINK_API_KEY || '';
const EVOLINK_BASE = (process.env.EVOLINK_API_BASE || 'https://api.evolink.ai').replace(/\/$/, '');
const EVOLINK_MODEL = process.env.EVOLINK_MODEL || 'grok-imagine-video-1.5-lite';
const VIDEO_DURATION = Math.max(1, Math.min(15, parseInt(process.env.VIDEO_DURATION) || 5));
const VIDEO_QUALITY = process.env.VIDEO_QUALITY || '720p';
const TEXT_KEY = process.env.TEXT_API_KEY || '';
const TEXT_BASE = (process.env.TEXT_API_BASE || 'https://api.openai.com/v1').replace(/\/$/, '');
const TEXT_MODEL = process.env.TEXT_MODEL || 'gpt-4o-mini';
const DEMO = !EVOLINK_KEY && !KLING_KEY;

// ---------- Banco JSON (camada trocável: load/save) ----------
const DEFAULT_CONFIG = {
  productName: 'Turma IA — Criador de Historinhas',
  tagline: 'Historinhas animadas com personagens que não mudam de cena',
  proPrice: 29.9, proDays: 30, proCredits: 30,
  freeCredits: 3, costPerVideo: 1,
  packs: [{ name: 'Pacote 10 créditos', credits: 10, price: 19.9 }, { name: 'Pacote 30 créditos', credits: 30, price: 44.9 }],
  checkoutLink: '', whatsapp: ''
};
const SEED_CHARACTERS = [
  { name: 'Protagonista', role: 'O cadeirante da turma', color: '#F26722', lockText: 'jovem cadeirante, pele morena clara (mesmo tom em todas as cenas, nunca escurecer nem clarear), cabelo preto cacheado curto, moletom amarelo vivo, calça jeans azul, tênis colorido, cadeira de rodas manual com estrutura laranja' },
  { name: 'Amiga dos patins', role: 'A amiga de patins rosa', color: '#7B4FA6', lockText: 'cabelo castanho cacheado LONGO E SOLTO em todas as cenas (nunca maria-chiquinha, nunca tiara, nunca preso), óculos redondos, camiseta roxa, shorts preto, patins rosa' },
  { name: 'Amigo do skate', role: 'O amigo do skate', color: '#0E9594', lockText: 'gordinho, boné vermelho virado pra frente, camiseta verde-azulada, calça preta, skate' }
];
let db;
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) { try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = null; } }
  if (!db) db = { users: [], sessions: [], characters: [], episodes: [], codes: [], ledger: [], config: { ...DEFAULT_CONFIG }, seq: 1 };
  db.config = { ...DEFAULT_CONFIG, ...db.config };
  saveDb();
}
function saveDb() { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
const id = () => db.seq++;
const now = () => new Date().toISOString();

// ---------- Segurança ----------
function hashPassword(pw) { const salt = crypto.randomBytes(16).toString('hex'); const hash = crypto.scryptSync(pw, salt, 64).toString('hex'); return `${salt}:${hash}`; }
function verifyPassword(pw, stored) { try { const [salt, hash] = stored.split(':'); return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(pw, salt, 64)); } catch { return false; } }
function sign(v) { return crypto.createHmac('sha256', SECRET).update(v).digest('hex'); }
function makeSession(userId) { const sid = crypto.randomBytes(32).toString('hex'); db.sessions.push({ sid, userId, createdAt: now() }); saveDb(); return `${sid}.${sign(sid)}`; }
function sessionUser(req) {
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('sess='));
  if (!cookie) return null;
  const [sid, sig] = decodeURIComponent(cookie.slice(5)).split('.');
  if (!sid || sign(sid) !== sig) return null;
  const s = db.sessions.find(x => x.sid === sid);
  return s ? db.users.find(u => u.id === s.userId) || null : null;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Usuários / créditos ----------
function publicUser(u) {
  const pro = u.proUntil && new Date(u.proUntil) > new Date();
  return { id: u.id, name: u.name, email: u.email, isAdmin: !!u.isAdmin, credits: u.credits, plan: pro ? 'pro' : 'gratis', proUntil: u.proUntil || null };
}
function seedCharacters(userId) { for (const c of SEED_CHARACTERS) db.characters.push({ id: id(), userId, ...c }); }
function ledger(userId, delta, kind, note) { const u = db.users.find(x => x.id === userId); db.ledger.unshift({ id: id(), userId, delta, kind, note, balanceAfter: u ? u.credits : 0, createdAt: now() }); }
function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase(); const pw = process.env.ADMIN_PASSWORD || '';
  if (!email || !pw) return;
  let u = db.users.find(x => x.email === email);
  if (!u) { u = { id: id(), name: process.env.ADMIN_NAME || 'Dono', email, passwordHash: hashPassword(pw), isAdmin: true, credits: 30, proUntil: new Date(Date.now() + 365 * 864e5).toISOString(), createdAt: now() }; db.users.push(u); seedCharacters(u.id); }
  else { u.isAdmin = true; }
  saveDb();
}

// ---------- Prompts travados ----------
const STYLE_BLOCK = 'Vídeo vertical 9:16, desenho animado 2D colorido e vibrante, traço marcado, cores saturadas, clima leve, engraçado e animado. Movimento de verdade, personagens se mexendo, nada de imagem parada com zoom. Sem texto na tela, sem legenda, sem logo.';
const NEGATIVE_BLOCK = 'NEGATIVO: sem mudar tom de pele, sem mudar cabelo, sem maria-chiquinha, sem tiara, sem trocar roupa, sem mudar o rosto, sem estilo 3D, sem imagem parada, sem texto, sem legenda, sem logo.';
function buildPrompt(scene, characters) {
  const locks = characters.map((c, i) => `${i + 1}. ${c.name}: ${c.lockText}`).join('\n');
  return `${STYLE_BLOCK}\n\nPERSONAGENS FIXOS — idênticos em todas as cenas, sem alterar nada:\n${locks}\nMesmo rosto, mesmo tom de pele, mesmo cabelo e mesma roupa em cada cena. Estilo de desenho igual em todas as cenas, nunca mudar pra 3D.\n\nCENA: ${scene.action}${scene.line ? `\nFala em português brasileiro: "${scene.line}"` : ''}\n\n${NEGATIVE_BLOCK}`;
}
function checklist(episode, characters) {
  return episode.scenes.map((s, i) => {
    const checks = {
      estilo: s.prompt.includes(STYLE_BLOCK),
      trava: characters.every(c => s.prompt.includes(c.lockText)),
      negativo: s.prompt.includes(NEGATIVE_BLOCK)
    };
    return { scene: i + 1, ...checks, ok: checks.estilo && checks.trava && checks.negativo };
  });
}

// ---------- Roteiro: API de texto opcional ou gerador local ----------
function localScript(theme, n) {
  const t = theme.trim() || 'uma aventura da turma';
  const beats = [
    { action: `A turma se reúne animada e descobre o desafio: ${t}. Todo mundo olha pra câmera, empolgado, e a aventura começa em corrida.`, line: 'Quem chegar por último paga o açaí!' },
    { action: `A amiga de patins passa na frente rindo, enquanto o amigo de skate quase cai numa pilha de caixas de papelão, sem se machucar.`, line: 'O açaí vai ser de graça pra mim!' },
    { action: `O protagonista vê uma rampa de atalho, sorri pra câmera e voa com a cadeira de rodas, pousando na frente dos amigos espantados.`, line: 'Atalho é comigo mesmo!' },
    { action: `Quase lá: um obstáculo engraçado aparece no caminho e a turma precisa se ajudar pra passar, em confusão boa.`, line: 'Espera! A gente tá chegando!' },
    { action: `Chegada empatada, todo mundo rindo numa bagunça boa. Eles se olham e depois olham pra câmera, confusos.`, line: 'Empatou! E agora, quem paga?' },
    { action: `Um personagem misterioso de óculos escuros aparece e lança um desafio ainda maior. A turma se espanta e depois sorri pra câmera.`, line: 'Amanhã tem revanche. Valendo o dobro.' }
  ];
  const scenes = [];
  for (let i = 0; i < n; i++) scenes.push(beats[Math.min(i, beats.length - 1)] && i < beats.length ? beats[i] : { action: `A aventura continua: ${t}, com a turma aprontando e rindo junta.`, line: 'Bora, turma!' });
  if (n >= 2) scenes[n - 1] = beats[5];
  const title = t.charAt(0).toUpperCase() + t.slice(1);
  return {
    title: title.length > 60 ? title.slice(0, 60) : title,
    coverText: 'VOCÊ NÃO VAI ACREDITAR!',
    caption: `Começou a historinha 🛹♿ ${title}… mas o final ninguém esperava! Episódio novo — amanhã tem continuação 👀 #novelinha #animacao #pcd #inclusao #humor`,
    pinnedComment: 'Quem vocês acham que ganha amanhã? 👀 Comenta aqui!',
    nextIdeas: ['A revanche valendo o dobro', 'O mistério do personagem de óculos escuros', 'A turma monta um plano maluco pra vencer'],
    scenes
  };
}
async function generateScript(theme, n, characters) {
  if (TEXT_KEY) {
    try {
      const r = await fetch(`${TEXT_BASE}/chat/completions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TEXT_KEY}` },
        body: JSON.stringify({ model: TEXT_MODEL, response_format: { type: 'json_object' }, messages: [
          { role: 'system', content: 'Você cria roteiros de historinhas animadas verticais em português brasileiro. Responda só JSON válido.' },
          { role: 'user', content: `Tema: ${theme}. Personagens: ${characters.map(c => c.name).join(', ')}. Gere ${n} cenas com gancho na primeira e cliffhanger na última. JSON: {"title":"","coverText":"","caption":"legenda curta com exatamente 5 hashtags, sem nome de plataforma","pinnedComment":"pergunta","nextIdeas":["","",""],"scenes":[{"action":"","line":"fala curta em pt-BR"}]}` }
        ] })
      });
      if (r.ok) { const j = await r.json(); const parsed = JSON.parse(j.choices[0].message.content); if (parsed.scenes && parsed.scenes.length) { parsed.scenes = parsed.scenes.slice(0, n); while (parsed.scenes.length < n) parsed.scenes.push(parsed.scenes[parsed.scenes.length - 1]); return parsed; } }
    } catch {}
  }
  return localScript(theme, n);
}

// ---------- Motor de vídeo (Kling) / demonstração ----------
function demoVideoSvg(scene, index) {
  const line = esc(scene.line || '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD93D"/><stop offset="1" stop-color="#FF7B54"/></linearGradient></defs>
  <rect width="720" height="1280" fill="url(#g)"/>
  <circle cx="360" cy="470" r="150" fill="#fff" opacity="0.9"><animate attributeName="r" values="140;160;140" dur="2s" repeatCount="indefinite"/></circle>
  <text x="360" y="455" font-family="Arial" font-size="90" text-anchor="middle">🎬</text>
  <text x="360" y="560" font-family="Arial" font-weight="bold" font-size="44" text-anchor="middle" fill="#33241C">CENA ${index + 1}</text>
  <text x="360" y="640" font-family="Arial" font-size="34" text-anchor="middle" fill="#33241C">MODO DEMONSTRAÇÃO</text>
  <foreignObject x="60" y="700" width="600" height="220"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Arial;font-size:34px;text-align:center;color:#33241C">${line}</div></foreignObject>
  <text x="360" y="1080" font-family="Arial" font-size="28" text-anchor="middle" fill="#33241C">Configure a chave do motor para gerar o vídeo real</text></svg>`;
}
async function evolinkGenerate(prompt) {
  const create = await fetch(`${EVOLINK_BASE}/v1/videos/generations`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${EVOLINK_KEY}` },
    body: JSON.stringify({ model: EVOLINK_MODEL, prompt, duration: VIDEO_DURATION, quality: VIDEO_QUALITY, aspect_ratio: '9:16' })
  });
  const cj = await create.json().catch(() => ({}));
  if (!create.ok || !cj.id) throw new Error('O motor de vídeo recusou a geração. Confira a chave e os créditos do motor.');
  for (let i = 0; i < 120; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const poll = await fetch(`${EVOLINK_BASE}/v1/tasks/${cj.id}`, { headers: { Authorization: `Bearer ${EVOLINK_KEY}` } });
    const pj = await poll.json().catch(() => ({}));
    if (pj.status === 'completed') {
      const v = pj.results && pj.results[0];
      if (v) return v;
      throw new Error('O motor terminou sem devolver o vídeo.');
    }
    if (pj.status === 'failed') throw new Error('A geração falhou no motor de vídeo. Crédito estornado.');
  }
  throw new Error('A geração demorou demais. Crédito estornado; tente de novo.');
}
async function generateVideo(prompt) {
  if (EVOLINK_KEY) return evolinkGenerate(prompt);
  return klingGenerate(prompt);
}
async function klingGenerate(prompt) {
  // Adaptador Kling: criação de tarefa text-to-video + polling. Ajuste KLING_API_BASE/MODEL conforme seu plano.
  const create = await fetch(`${KLING_BASE}/v1/videos/text2video`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KLING_KEY}` },
    body: JSON.stringify({ model_name: KLING_MODEL, prompt, duration: '10', aspect_ratio: '9:16', mode: 'std' })
  });
  const cj = await create.json().catch(() => ({}));
  const taskId = cj.data && (cj.data.task_id || cj.data.id);
  if (!create.ok || !taskId) throw new Error('O motor de vídeo recusou a geração. Confira a chave e os créditos do motor.');
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 5000));
    const poll = await fetch(`${KLING_BASE}/v1/videos/text2video/${taskId}`, { headers: { Authorization: `Bearer ${KLING_KEY}` } });
    const pj = await poll.json().catch(() => ({}));
    const d = pj.data || {};
    if (d.task_status === 'succeed') {
      const v = d.task_result && d.task_result.videos && d.task_result.videos[0];
      if (v && v.url) return v.url;
      throw new Error('O motor terminou sem devolver o vídeo.');
    }
    if (d.task_status === 'failed') throw new Error('A geração falhou no motor de vídeo. Crédito estornado.');
  }
  throw new Error('A geração demorou demais. Crédito estornado; tente de novo.');
}

// ---------- HTTP helpers ----------
function send(res, status, body, type = 'application/json') {
  const data = type === 'application/json' ? JSON.stringify(body) : body;
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(data);
}
function readBody(req) {
  return new Promise(resolve => { let b = ''; req.on('data', c => { b += c; if (b.length > 2e6) req.destroy(); }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } }); });
}
function requireUser(req, res) { const u = sessionUser(req); if (!u) { send(res, 401, { error: 'Faça login para continuar.' }); return null; } return u; }
function episodeView(ep, characters) {
  return { ...ep, checklist: checklist(ep, characters), videosReady: ep.scenes.filter(s => s.videoUrl || s.demoSvg).length };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    // Arquivos estáticos
    if (req.method === 'GET' && !p.startsWith('/api/')) {
      const file = p === '/' ? 'index.html' : p.slice(1);
      const full = path.join(__dirname, 'public', path.normalize(file));
      if (!full.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        return send(res, 200, fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8'), 'text/html');
      }
      const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
      return send(res, 200, fs.readFileSync(full), types[path.extname(full)] || 'application/octet-stream');
    }
    const body = req.method === 'POST' ? await readBody(req) : {};
    const user = sessionUser(req);

    if (p === '/api/public' && req.method === 'GET') return send(res, 200, { config: db.config, demoMode: DEMO, user: user ? publicUser(user) : null });
    if (p === '/api/register' && req.method === 'POST') {
      const name = String(body.name || '').trim(), email = String(body.email || '').trim().toLowerCase(), pw = String(body.password || '');
      if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || pw.length < 6) return send(res, 400, { error: 'Preencha nome, e-mail válido e senha com pelo menos 6 caracteres.' });
      if (db.users.some(u => u.email === email)) return send(res, 400, { error: 'Este e-mail já tem conta. Faça login.' });
      const u = { id: id(), name, email, passwordHash: hashPassword(pw), isAdmin: false, credits: db.config.freeCredits, proUntil: null, createdAt: now() };
      db.users.push(u); seedCharacters(u.id); ledger(u.id, u.credits, 'bonus', 'Créditos grátis de boas-vindas');
      const sess = makeSession(u.id);
      res.setHeader('Set-Cookie', `sess=${encodeURIComponent(sess)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 86400}`);
      return send(res, 200, { user: publicUser(u) });
    }
    if (p === '/api/login' && req.method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const u = db.users.find(x => x.email === email);
      if (!u || !verifyPassword(String(body.password || ''), u.passwordHash)) return send(res, 401, { error: 'E-mail ou senha incorretos.' });
      const sess = makeSession(u.id);
      res.setHeader('Set-Cookie', `sess=${encodeURIComponent(sess)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 86400}`);
      return send(res, 200, { user: publicUser(u) });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', 'sess=; HttpOnly; Path=/; Max-Age=0');
      return send(res, 200, { ok: true });
    }
    const u = requireUser(req, res); if (!u) return;
    const myChars = () => db.characters.filter(c => c.userId === u.id);

    if (p === '/api/home' && req.method === 'GET') return send(res, 200, {
      user: publicUser(u), config: db.config, demoMode: DEMO, characters: myChars(),
      episodes: db.episodes.filter(e => e.userId === u.id).map(e => ({ id: e.id, title: e.title, theme: e.theme, sceneCount: e.scenes.length, videosReady: e.scenes.filter(s => s.videoUrl || s.demoSvg).length, createdAt: e.createdAt })),
      ledger: db.ledger.filter(l => l.userId === u.id).slice(0, 30)
    });
    if (p === '/api/characters' && req.method === 'POST') {
      const name = String(body.name || '').trim(), lockText = String(body.lockText || '').trim();
      if (!name || !lockText) return send(res, 400, { error: 'Dê nome e descrição travada ao personagem.' });
      if (body.id) { const c = db.characters.find(x => x.id === body.id && x.userId === u.id); if (!c) return send(res, 404, { error: 'Personagem não encontrado.' }); Object.assign(c, { name, role: String(body.role || ''), color: String(body.color || c.color), lockText }); }
      else db.characters.push({ id: id(), userId: u.id, name, role: String(body.role || ''), color: String(body.color || '#FF7B54'), lockText });
      saveDb(); return send(res, 200, { characters: myChars() });
    }
    if (p === '/api/characters/delete' && req.method === 'POST') {
      db.characters = db.characters.filter(c => !(c.id === body.id && c.userId === u.id)); saveDb();
      return send(res, 200, { characters: myChars() });
    }
    if (p === '/api/episodes' && req.method === 'POST') {
      const theme = String(body.theme || '').trim();
      const n = Math.max(2, Math.min(10, parseInt(body.sceneCount) || 6));
      if (!theme) return send(res, 400, { error: 'Digite o tema da historinha.' });
      const characters = myChars();
      if (!characters.length) return send(res, 400, { error: 'Cadastre pelo menos um personagem travado.' });
      const script = await generateScript(theme, n, characters);
      const ep = { id: id(), userId: u.id, theme, title: script.title, coverText: script.coverText, caption: script.caption, pinnedComment: script.pinnedComment, nextIdeas: script.nextIdeas, createdAt: now(),
        scenes: script.scenes.map(s => ({ action: s.action, line: s.line || '', prompt: '', videoUrl: null, demoSvg: null, status: 'idle', error: null })) };
      ep.scenes.forEach(s => { s.prompt = buildPrompt(s, characters); });
      db.episodes.unshift(ep); saveDb();
      return send(res, 200, { episode: episodeView(ep, characters) });
    }
    const epMatch = p.match(/^\/api\/episodes\/(\d+)$/);
    if (epMatch && req.method === 'GET') {
      const ep = db.episodes.find(e => e.id === +epMatch[1] && e.userId === u.id);
      if (!ep) return send(res, 404, { error: 'Episódio não encontrado.' });
      return send(res, 200, { episode: episodeView(ep, myChars()) });
    }
    if (p === '/api/episodes/delete' && req.method === 'POST') {
      db.episodes = db.episodes.filter(e => !(e.id === body.id && e.userId === u.id)); saveDb();
      return send(res, 200, { ok: true });
    }
    // Geração de vídeo (uma cena ou todas)
    if ((p === '/api/video' || p === '/api/video/all') && req.method === 'POST') {
      const ep = db.episodes.find(e => e.id === body.episodeId && e.userId === u.id);
      if (!ep) return send(res, 404, { error: 'Episódio não encontrado.' });
      const indexes = p === '/api/video/all' ? ep.scenes.map((s, i) => i).filter(i => !ep.scenes[i].videoUrl && !ep.scenes[i].demoSvg) : [body.sceneIndex];
      if (!indexes.length) return send(res, 400, { error: 'Todas as cenas já têm vídeo.' });
      const cost = db.config.costPerVideo * indexes.length;
      if (u.credits < cost) return send(res, 402, { error: `Créditos insuficientes: precisa de ${cost}, você tem ${u.credits}. Veja os planos.` });
      u.credits -= cost; ledger(u.id, -cost, 'uso', `Vídeo de ${indexes.length} cena(s) — ${ep.title}`); saveDb();
      const results = [];
      for (const i of indexes) {
        const scene = ep.scenes[i];
        try {
          if (DEMO) { scene.demoSvg = demoVideoSvg(scene, i); scene.videoUrl = null; scene.status = 'demo'; }
          else { scene.videoUrl = await generateVideo(scene.prompt); scene.demoSvg = null; scene.status = 'ready'; }
          scene.error = null; results.push({ scene: i + 1, ok: true, demo: DEMO });
        } catch (e) {
          u.credits += db.config.costPerVideo; ledger(u.id, db.config.costPerVideo, 'estorno', `Estorno da cena ${i + 1}: ${e.message}`);
          scene.status = 'error'; scene.error = e.message; results.push({ scene: i + 1, ok: false, error: e.message });
        }
        saveDb();
      }
      return send(res, 200, { episode: episodeView(ep, myChars()), user: publicUser(u), results, demoMode: DEMO });
    }
    if (p === '/api/redeem' && req.method === 'POST') {
      const code = db.codes.find(c => c.code === String(body.code || '').trim().toUpperCase() && !c.usedBy && !c.disabled);
      if (!code) return send(res, 400, { error: 'Código inválido ou já usado.' });
      code.usedBy = u.id; code.usedAt = now();
      if (code.credits) { u.credits += code.credits; ledger(u.id, code.credits, 'codigo', `Código resgatado: +${code.credits} créditos`); }
      if (code.proDays) { const base = u.proUntil && new Date(u.proUntil) > new Date() ? new Date(u.proUntil) : new Date(); u.proUntil = new Date(base.getTime() + code.proDays * 864e5).toISOString(); ledger(u.id, 0, 'pro', `Pro ativado por ${code.proDays} dias`); }
      saveDb(); return send(res, 200, { user: publicUser(u), message: 'Código ativado com sucesso!' });
    }
    // Admin / dono
    if (p.startsWith('/api/admin/')) {
      if (!u.isAdmin) return send(res, 403, { error: 'Área só do dono.' });
      if (p === '/api/admin' && req.method === 'GET') return send(res, 200, { config: db.config, codes: db.codes.slice(-50).reverse(), users: db.users.map(publicUser), ledger: db.ledger.slice(0, 50) });
      if (p === '/api/admin/config' && req.method === 'POST') {
        const c = body.config || {};
        db.config = { ...db.config, productName: String(c.productName || db.config.productName), tagline: String(c.tagline || db.config.tagline),
          proPrice: +c.proPrice || db.config.proPrice, proDays: +c.proDays || db.config.proDays, proCredits: +c.proCredits || db.config.proCredits,
          freeCredits: +c.freeCredits >= 0 ? +c.freeCredits : db.config.freeCredits, costPerVideo: +c.costPerVideo || 1,
          checkoutLink: String(c.checkoutLink || ''), whatsapp: String(c.whatsapp || ''),
          packs: Array.isArray(c.packs) && c.packs.length ? c.packs.map(x => ({ name: String(x.name), credits: +x.credits || 0, price: +x.price || 0 })) : db.config.packs };
        saveDb(); return send(res, 200, { config: db.config });
      }
      if (p === '/api/admin/codes' && req.method === 'POST') {
        const qty = Math.max(1, Math.min(100, parseInt(body.qty) || 1));
        const created = [];
        for (let i = 0; i < qty; i++) {
          const code = 'HIST-' + crypto.randomBytes(4).toString('hex').toUpperCase();
          const entry = { id: id(), code, credits: +body.credits || 0, proDays: +body.proDays || 0, usedBy: null, disabled: false, createdAt: now() };
          db.codes.push(entry); created.push(entry);
        }
        saveDb(); return send(res, 200, { codes: created });
      }
      if (p === '/api/admin/adjust' && req.method === 'POST') {
        const target = db.users.find(x => x.id === body.userId);
        if (!target) return send(res, 404, { error: 'Cliente não encontrado.' });
        if (body.credits) { target.credits += +body.credits; ledger(target.id, +body.credits, 'admin', 'Créditos liberados pelo dono'); }
        if (body.proDays) { const base = target.proUntil && new Date(target.proUntil) > new Date() ? new Date(target.proUntil) : new Date(); target.proUntil = new Date(base.getTime() + (+body.proDays) * 864e5).toISOString(); ledger(target.id, 0, 'pro', `Pro liberado pelo dono (${body.proDays} dias)`); }
        saveDb(); return send(res, 200, { user: publicUser(target) });
      }
    }
    return send(res, 404, { error: 'Rota não encontrada.' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { error: 'Algo deu errado no servidor. Tente de novo.' });
  }
});

loadDb(); ensureAdmin();
server.listen(PORT, () => console.log(`IA Historinhas rodando em http://localhost:${PORT} ${DEMO ? '(MODO DEMONSTRAÇÃO — sem chave do motor)' : '(motor de vídeo ligado)'}`));
