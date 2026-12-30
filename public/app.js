'use strict';
const $ = s => document.querySelector(s);
const app = $('#app');
let state = { config: null, demoMode: false, user: null, home: null, episode: null, tab: 'inicio' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3400); }
async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Algo deu errado. Tente de novo.');
  return j;
}
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg || 'Copiado! ✅'); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(msg || 'Copiado! ✅'); }
}
function buyLink() {
  const c = state.config;
  if (c.checkoutLink) return c.checkoutLink;
  if (c.whatsapp) return 'https://wa.me/' + c.whatsapp.replace(/\D/g, '') + '?text=' + encodeURIComponent('Oi! Quero assinar o ' + c.productName);
  return null;
}
function renderTop() {
  $('#productName').textContent = state.config.productName.split('—')[0].trim();
  const u = state.user;
  $('#topActions').innerHTML = u
    ? `<span class="badge ${u.plan === 'pro' ? 'pro' : 'free'}" style="${u.plan === 'pro' ? '' : 'background:#EFE7FA;color:#5B3B8C'}">${u.plan === 'pro' ? '👑 PRO' : 'Grátis'}</span>
       <button class="btn small ghost" onclick="go('planos')">🪙 ${u.credits} créditos</button>
       <button class="btn small ghost" onclick="logout()">Sair</button>`
    : `<button class="btn small ghost" onclick="go('login')">Entrar</button>
       <button class="btn small" onclick="go('cadastro')">Começar grátis</button>`;
}
window.go = async tab => { state.tab = tab; if (tab !== 'episodio') state.episode = null; await render(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
window.logout = async () => { await api('/api/logout', {}); state.user = null; state.home = null; go('inicio'); };

function landing() {
  const c = state.config, link = buyLink();
  return `
  <section class="hero">
    <span class="pill">✨ IA de historinhas animadas</span>
    <h1>Personagens que <span class="hl">não mudam</span> de cena. Nunca.</h1>
    <p class="sub">${esc(c.tagline)}. Você digita a ideia, a IA monta o roteiro cena por cena, trava a turma inteira e gera os vídeos prontos pra postar.</p>
    <div class="hero-ctas">
      <button class="btn big" onclick="go('${state.user ? 'criar' : 'cadastro'}')">🎬 Criar minha historinha</button>
      <button class="btn big purple" onclick="document.getElementById('planos').scrollIntoView({behavior:'smooth'})">Ver planos</button>
    </div>
    <p class="hero-note">🎁 Comece com ${c.freeCredits} créditos grátis · Sem cartão · Cada vídeo consome ${c.costPerVideo} crédito</p>
    <div class="turma-strip">
      <div class="turma-card"><span class="turma-emoji">♿</span><b>Protagonista</b><span>moletom amarelo · cadeira laranja</span><br><span class="lock-chip">🔒 travado</span></div>
      <div class="turma-card"><span class="turma-emoji">🛼</span><b>Amiga dos patins</b><span>cabelo solto · óculos · roxo</span><br><span class="lock-chip">🔒 travada</span></div>
      <div class="turma-card"><span class="turma-emoji">🛹</span><b>Amigo do skate</b><span>boné vermelho · skate</span><br><span class="lock-chip">🔒 travado</span></div>
    </div>
  </section>
  ${state.demoMode ? '<div class="alert warn center">⚠️ Modo demonstração ativo: o motor de vídeo ainda não foi configurado pelo dono. Roteiros, prompts e legendas funcionam; o vídeo real entra quando a chave for ligada.</div>' : ''}
  <section class="section">
    <h2>Como funciona</h2><p class="lead">Do tema ao episódio pronto em três passos, direto do celular.</p>
    <div class="grid">
      <div class="card"><div class="step-num">1</div><h3>Digite a ideia 💡</h3><p>“Corrida maluca valendo um açaí gigante” — a IA monta o roteiro cena por cena, com gancho no começo, falas em português e final com “continua amanhã”.</p></div>
      <div class="card"><div class="step-num">2</div><h3>A turma fica travada 🔒</h3><p>Mesmo rosto, mesmo tom de pele, mesmo cabelo e mesma roupa em todas as cenas. Um checklist confere cada cena antes de gerar.</p></div>
      <div class="card"><div class="step-num">3</div><h3>Gere e poste 🎬</h3><p>Vídeo vertical por cena, legenda com hashtags, comentário fixado e capa prontos. Baixe e poste onde quiser.</p></div>
    </div>
  </section>
  <section class="section">
    <h2>Feito pra quem cria todo dia</h2><p class="lead">Novelinhas, historinhas e séries animadas sem o personagem virar outra pessoa no meio do episódio.</p>
    <div class="grid">
      <div class="card"><div class="icon" style="background:#FFE9E0">🎭</div><h3>Personagens seus</h3><p>Edite a turma ou crie personagens novos com descrição travada. A IA usa a mesma descrição em todas as cenas, sempre.</p></div>
      <div class="card"><div class="icon" style="background:#EFE7FA">✍️</div><h3>Roteiro completo</h3><p>Cenas, falas, legenda, comentário fixado, texto de capa e ideias dos próximos episódios — tudo de uma vez.</p></div>
      <div class="card"><div class="icon" style="background:#E0F6F5">✅</div><h3>Checklist sem erros</h3><p>Antes de gerar, o app confere estilo, trava dos personagens e bloco negativo em cada cena. Só gera quando tá tudo verde.</p></div>
    </div>
  </section>
  <section class="section" id="planos">
    <h2>Planos simples</h2><p class="lead">Crédito é o que gera vídeo: ${c.costPerVideo} crédito por cena. Sem promessa de ilimitado — você sabe exatamente o que tem.</p>
    <div class="grid">
      <div class="card plan"><h3>Grátis</h3><div class="price">R$ 0</div><p class="muted">pra testar</p>
        <ul><li>${c.freeCredits} créditos de boas-vindas</li><li>Turma travada editável</li><li>Roteiro, prompts e legenda</li><li>Vídeo por cena com créditos</li></ul>
        <button class="btn ghost block" onclick="go('${state.user ? 'criar' : 'cadastro'}')">Começar grátis</button></div>
      <div class="card plan pro"><span class="tag">⭐ MAIS ESCOLHIDO</span><h3>Pro</h3>
        <div class="price">${money(c.proPrice)}<small>/${c.proDays} dias</small></div><p class="muted">${c.proCredits} créditos inclusos</p>
        <ul><li>${c.proCredits} créditos todo período</li><li>Gerar todas as cenas de uma vez</li><li>Personagens e episódios sem limite</li><li>Prioridade na geração</li></ul>
        ${link ? `<a class="btn block" href="${esc(link)}" target="_blank" rel="noopener">👑 Quero o Pro</a>` : `<button class="btn block" onclick="go('planos')">👑 Quero o Pro</button>`}
        <p class="muted" style="margin-top:12px;font-size:13.5px">Pagamento via Pix/checkout. Você recebe um código e ativa aqui no app.</p></div>
      <div class="card plan"><h3>Pacotes avulsos</h3><div class="price" style="font-size:34px;padding-top:10px">sem mensalidade</div><p class="muted">créditos que não expiram</p>
        <ul>${c.packs.map(p => `<li>${esc(p.name)} — ${money(p.price)}</li>`).join('')}<li>Use quando quiser</li><li>Ativação por código</li></ul>
        ${link ? `<a class="btn teal block" href="${esc(link)}" target="_blank" rel="noopener">Comprar créditos</a>` : `<button class="btn teal block" onclick="go('planos')">Comprar créditos</button>`}</div>
    </div>
  </section>
  <section class="section faq">
    <h2>Perguntas diretas</h2><p class="lead">Sem letra miúda.</p>
    <details><summary>O vídeo é ilimitado?</summary><p>Não. Cada cena gerada consome ${c.costPerVideo} crédito, porque gerar vídeo custa processamento de verdade. Você sempre vê seu saldo e só gasta quando aperta gerar. Se der erro, o crédito volta automático.</p></details>
    <details><summary>Os personagens mudam de cena?</summary><p>A trava existe pra isso não acontecer: a mesma descrição completa de cada personagem entra em todas as cenas, com estilo fixo e bloco negativo. O checklist confere antes de gerar.</p></details>
    <details><summary>Como pago?</summary><p>Via Pix ou checkout pelo link do dono. Depois do pagamento você recebe um código de ativação e resgata aqui no app — créditos e Pro entram na hora.</p></details>
    <details><summary>Preciso de computador?</summary><p>Não. O app foi feito pro celular: botões grandes, telas simples e download direto do vídeo vertical.</p></details>
  </section>`;
}

function authForm(mode) {
  const isLogin = mode === 'login';
  return `<div class="form-card">
    <div class="center" style="font-size:52px">${isLogin ? '👋' : '🎬'}</div>
    <h2>${isLogin ? 'Bem-vindo de volta!' : 'Crie sua conta grátis'}</h2>
    <p class="sub">${isLogin ? 'Entre pra continuar suas historinhas.' : `Ganhe ${state.config.freeCredits} créditos pra testar a IA.`}</p>
    <form id="authForm">
      ${isLogin ? '' : '<label>Seu nome</label><input name="name" required autocomplete="name" placeholder="Como te chamam?">'}
      <label>E-mail</label><input name="email" type="email" required autocomplete="email" placeholder="voce@email.com">
      <label>Senha</label><input name="password" type="password" required minlength="6" autocomplete="${isLogin ? 'current-password' : 'new-password'}" placeholder="Mínimo 6 caracteres">
      <div id="authError"></div>
      <button class="btn block big mt" type="submit">${isLogin ? 'Entrar' : 'Criar conta e ganhar créditos 🎁'}</button>
    </form>
    <p class="center muted mt">${isLogin ? 'Ainda não tem conta?' : 'Já tem conta?'} <a href="#" onclick="go('${isLogin ? 'cadastro' : 'login'}');return false">${isLogin ? 'Cadastre-se grátis' : 'Faça login'}</a></p>
  </div>`;
}
function bindAuth(mode) {
  const f = $('#authForm'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(f));
    try {
      const j = await api(mode === 'login' ? '/api/login' : '/api/register', data);
      state.user = j.user; toast(`Olá, ${j.user.name.split(' ')[0]}! 🎉`); go('criar');
    } catch (err) { $('#authError').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
  };
}

function tabs() {
  const u = state.user;
  const items = [['criar', '🎬 Criar'], ['episodios', '📚 Episódios'], ['turma', '🎭 Minha turma'], ['planos', '🪙 Planos']];
  if (u && u.isAdmin) items.push(['vender', '💰 Vender']);
  return `<nav class="tabs">${items.map(([k, label]) => `<button class="tab ${state.tab === k || (k === 'episodios' && state.tab === 'episodio') ? 'active' : ''}" onclick="go('${k}')">${label}</button>`).join('')}</nav>`;
}
function walletHtml() {
  const u = state.user;
  return `<div class="wallet mb"><span class="coins">🪙</span>
    <div style="flex:1;min-width:160px"><b>${u.credits} créditos</b><span>${u.plan === 'pro' ? 'Plano Pro ativo 👑' : 'Plano Grátis'} · cada vídeo de cena custa ${state.config.costPerVideo} crédito</span></div>
    <button class="btn small" onclick="go('planos')">Comprar créditos</button></div>
    ${state.demoMode ? '<div class="alert warn">⚠️ <b>Modo demonstração:</b> o motor de vídeo ainda não foi configurado. Você pode criar roteiros e prompts; o vídeo real entra quando o dono ligar a chave do motor.</div>' : ''}`;
}
function criarHtml() {
  return `${tabs()}${walletHtml()}
  <div class="card" style="padding:28px">
    <h2 style="font-size:30px">Qual é a historinha de hoje? 🎬</h2>
    <p class="muted">Digite a ideia do seu jeito. A IA monta o episódio com a sua turma travada.</p>
    <form id="createForm">
      <label>Tema / ideia do episódio</label>
      <textarea name="theme" required placeholder="Ex.: corrida maluca valendo um açaí gigante"></textarea>
      <label>Quantas cenas?</label>
      <select name="sceneCount"><option value="4">4 cenas (curtinho)</option><option value="6" selected>6 cenas (padrão)</option><option value="8">8 cenas</option><option value="10">10 cenas</option></select>
      <div id="createError"></div>
      <button class="btn block big mt" type="submit" id="createBtn">✨ Criar episódio</button>
    </form>
    <div class="row mt">${['Corrida maluca valendo um açaí gigante', 'O atalho misterioso que ninguém conhece', 'A turma salva o aniversário da vizinha'].map(t => `<button class="btn small ghost" onclick="document.querySelector('[name=theme]').value='${t}'">${t}</button>`).join('')}</div>
  </div>`;
}
function episodiosHtml() {
  const eps = state.home.episodes;
  return `${tabs()}${walletHtml()}
  <h2 style="font-size:30px" class="mb">Meus episódios 📚</h2>
  ${eps.length ? `<div class="grid">${eps.map(e => `<div class="card">
    <div class="icon" style="background:#FFE9E0">🎬</div><h3>${esc(e.title)}</h3>
    <p>${esc(e.theme)}</p><p class="mt"><b>${e.videosReady}/${e.sceneCount}</b> cenas com vídeo</p>
    <div class="row mt"><button class="btn small" onclick="openEpisode(${e.id})">Abrir</button>
    <button class="btn small ghost" onclick="deleteEpisode(${e.id})">Apagar</button></div></div>`).join('')}</div>`
  : '<div class="card center" style="padding:44px"><div style="font-size:56px">🍿</div><h3>Nenhum episódio ainda</h3><p class="muted">Crie o primeiro e ele fica salvo aqui.</p><button class="btn mt" onclick="go(\'criar\')">🎬 Criar episódio</button></div>'}`;
}
window.openEpisode = async id => { const j = await api('/api/episodes/' + id); state.episode = j.episode; state.tab = 'episodio'; render(); window.scrollTo(0, 0); };
window.deleteEpisode = async id => { if (!confirm('Apagar este episódio?')) return; await api('/api/episodes/delete', { id }); await loadHome(); render(); };
function episodioHtml() {
  const e = state.episode, c = state.config;
  const allOk = e.checklist.every(x => x.ok);
  return `${tabs()}
  <button class="btn small ghost mb" onclick="go('episodios')">← Voltar</button>
  <h2 style="font-size:clamp(28px,6vw,40px)">${esc(e.title)}</h2>
  <p class="muted mb">Tema: ${esc(e.theme)} · ${e.videosReady}/${e.scenes.length} cenas com vídeo</p>
  <div class="alert ${allOk ? 'ok' : 'err'}">${allOk ? '✅ Checklist sem erros: estilo, trava dos personagens e bloco negativo conferidos em todas as cenas.' : '⚠️ Alguma cena falhou no checklist. Confira a trava da turma antes de gerar.'}</div>
  ${state.demoMode ? '<div class="alert warn">⚠️ Modo demonstração: gerar vídeo aqui mostra uma prévia animada de demonstração, não o vídeo real. O vídeo real entra com a chave do motor configurada.</div>' : ''}
  <div class="card mb"><div class="row between"><div><h3>🎬 Vídeo do episódio</h3><p class="muted">Saldo: <b>${state.user.credits} créditos</b> · ${c.costPerVideo} crédito por cena · estorno automático se der erro</p></div>
  <button class="btn" id="genAllBtn" onclick="genVideo(null)">▶️ Gerar todos os vídeos</button></div><div id="genError"></div></div>
  ${e.scenes.map((s, i) => { const chk = e.checklist[i]; return `<div class="scene">
    <div class="scene-head"><span class="scene-num">${i + 1}</span><h3>Cena ${i + 1}</h3>
      <span class="check ${chk.ok ? 'ok' : 'bad'}">${chk.ok ? '✅ sem erros' : '⚠️ conferir'}</span>
      ${s.status === 'demo' ? '<span class="badge demo">demonstração</span>' : ''}</div>
    <p style="font-weight:700">${esc(s.action)}</p>
    ${s.line ? `<div class="line">💬 “${esc(s.line)}”</div>` : ''}
    ${s.videoUrl ? `<div class="video-frame"><video src="${esc(s.videoUrl)}" controls playsinline loop></video></div>
      <div class="row center" style="justify-content:center"><a class="btn small teal" href="${esc(s.videoUrl)}" download target="_blank" rel="noopener">⬇️ Baixar cena</a></div>` : ''}
    ${s.demoSvg ? `<div class="video-frame"><img alt="Prévia de demonstração da cena ${i + 1}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.demoSvg)}"></div>` : ''}
    ${s.error ? `<div class="alert err">${esc(s.error)}</div>` : ''}
    <div class="row mt">
      <button class="btn small" onclick="genVideo(${i})">${s.videoUrl || s.demoSvg ? '🔄 Refazer vídeo' : '▶️ Gerar vídeo'} (${c.costPerVideo} crédito)</button>
      <button class="btn small ghost" onclick="copyText(state.episode.scenes[${i}].prompt,'Prompt da cena ${i + 1} copiado! 📋')">📋 Copiar prompt</button>
    </div>
    <details class="mt"><summary style="font-weight:900;cursor:pointer">Ver prompt travado da cena</summary><div class="prompt-box mt">${esc(s.prompt)}</div></details>
    <div class="checks">
      <span class="check ${chk.estilo ? 'ok' : 'bad'}">${chk.estilo ? '✅' : '✗'} estilo 2D fixo</span>
      <span class="check ${chk.trava ? 'ok' : 'bad'}">${chk.trava ? '✅' : '✗'} trava dos personagens</span>
      <span class="check ${chk.negativo ? 'ok' : 'bad'}">${chk.negativo ? '✅' : '✗'} bloco negativo</span>
    </div></div>`; }).join('')}
  <div class="grid">
    <div class="card"><h3>📝 Legenda do post</h3><p class="mt" style="color:var(--ink)">${esc(e.caption)}</p>
      <button class="btn small mt" onclick="copyText(state.episode.caption,'Legenda copiada! 📋')">📋 Copiar legenda</button></div>
    <div class="card"><h3>📌 Comentário fixado</h3><p class="mt" style="color:var(--ink)">${esc(e.pinnedComment)}</p>
      <button class="btn small mt" onclick="copyText(state.episode.pinnedComment,'Comentário copiado! 📋')">📋 Copiar comentário</button></div>
    <div class="card"><h3>🖼️ Texto de capa</h3><p class="mt" style="color:var(--ink);font-family:'Baloo 2';font-size:22px">${esc(e.coverText)}</p>
      <button class="btn small mt" onclick="copyText(state.episode.coverText,'Capa copiada! 📋')">📋 Copiar capa</button></div>
    <div class="card"><h3>💡 Próximos episódios</h3><ul style="font-weight:700;color:#4A3A5E">${(e.nextIdeas || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
  </div>`;
}
window.genVideo = async sceneIndex => {
  const btns = document.querySelectorAll('button'); btns.forEach(b => b.disabled = true);
  toast(sceneIndex === null ? 'Gerando os vídeos… pode levar minutos 🎬' : 'Gerando o vídeo da cena… 🎬');
  try {
    const j = sceneIndex === null
      ? await api('/api/video/all', { episodeId: state.episode.id })
      : await api('/api/video', { episodeId: state.episode.id, sceneIndex });
    state.episode = j.episode; state.user = j.user;
    const failed = j.results.filter(r => !r.ok);
    toast(failed.length ? 'Alguma cena deu erro — crédito estornado.' : (j.demoMode ? 'Prévia de demonstração pronta 🎬' : 'Vídeo pronto! 🎉'));
  } catch (err) { const el = $('#genError'); if (el) el.innerHTML = `<div class="alert err">${esc(err.message)}</div>`; toast(err.message); }
  renderTop(); render();
};
function turmaHtml() {
  const chars = state.home.characters;
  const emojis = ['♿', '🛼', '🛹', '⭐', '🎭', '🦸'];
  return `${tabs()}
  <h2 style="font-size:30px">Minha turma 🎭</h2>
  <p class="muted mb">A descrição travada entra igual em todas as cenas. É isso que impede o personagem de mudar.</p>
  <div class="grid">${chars.map((c, i) => `<div class="card char-card" style="--c:${esc(c.color)}">
    <div style="font-size:46px">${emojis[i % emojis.length]}</div><h3>${esc(c.name)}</h3><p>${esc(c.role)}</p>
    <div class="lock mt">🔒 ${esc(c.lockText)}</div>
    <div class="row mt"><button class="btn small ghost" onclick="editChar(${c.id})">✏️ Editar</button>
    <button class="btn small ghost" onclick="deleteChar(${c.id})">Apagar</button></div></div>`).join('')}</div>
  <div class="card mt" style="padding:26px"><h3 id="charFormTitle">➕ Novo personagem travado</h3>
    <form id="charForm"><input type="hidden" name="id">
      <label>Nome</label><input name="name" required placeholder="Ex.: Vizinha do açaí">
      <label>Papel na turma</label><input name="role" placeholder="Ex.: A dona da loja">
      <label>Descrição travada (tom de pele, cabelo, roupa, acessórios — tudo que nunca muda)</label>
      <textarea name="lockText" required placeholder="Ex.: pele morena, cabelo preto preso em coque, avental roxo, óculos de aro fino"></textarea>
      <label>Cor do card</label><input name="color" type="color" value="#FF7B54" style="height:56px;padding:6px">
      <button class="btn block mt" type="submit">💾 Salvar personagem</button>
    </form></div>`;
}
window.editChar = id => {
  const c = state.home.characters.find(x => x.id === id); if (!c) return;
  const f = $('#charForm');
  f.id.value = c.id; f.name.value = c.name; f.role.value = c.role; f.lockText.value = c.lockText; f.color.value = c.color;
  $('#charFormTitle').textContent = '✏️ Editando: ' + c.name;
  f.scrollIntoView({ behavior: 'smooth' });
};
window.deleteChar = async id => { if (!confirm('Apagar este personagem?')) return; await api('/api/characters/delete', { id }); await loadHome(); render(); };
function planosHtml() {
  const c = state.config, u = state.user, link = buyLink();
  return `${tabs()}${walletHtml()}
  <h2 style="font-size:30px" class="mb">Planos e créditos 🪙</h2>
  <div class="grid">
    <div class="card plan"><h3>Grátis</h3><div class="price">R$ 0</div><ul><li>${c.freeCredits} créditos ao criar conta</li><li>Turma travada</li><li>Roteiro e legenda</li></ul></div>
    <div class="card plan pro"><span class="tag">⭐ PRO</span><h3>Pro</h3><div class="price">${money(c.proPrice)}<small>/${c.proDays} dias</small></div>
      <ul><li>${c.proCredits} créditos inclusos</li><li>Gerar tudo de uma vez</li><li>Sem limites de turma/episódios</li></ul>
      ${link ? `<a class="btn block" href="${esc(link)}" target="_blank" rel="noopener">👑 Assinar o Pro</a>` : '<p class="muted">Fale com o dono para assinar e receber seu código.</p>'}</div>
    <div class="card plan"><h3>Pacotes</h3><ul>${c.packs.map(p => `<li>${esc(p.name)} — ${money(p.price)}</li>`).join('')}</ul>
      ${link ? `<a class="btn teal block" href="${esc(link)}" target="_blank" rel="noopener">Comprar créditos</a>` : ''}</div>
  </div>
  <div class="card mt" style="padding:26px"><h3>🎟️ Tenho um código de ativação</h3>
    <p class="muted">Comprou via Pix/checkout? Cole o código que você recebeu:</p>
    <form id="redeemForm"><label>Código</label><input name="code" required placeholder="HIST-XXXXXXXX" style="text-transform:uppercase">
    <div id="redeemMsg"></div><button class="btn block mt" type="submit">Ativar código ✨</button></form></div>
  <h3 class="mt mb" style="font-size:22px">Movimentações</h3>
  <div class="ledger">${(state.home.ledger || []).map(l => `<div><span>${esc(l.note)}</span><span class="${l.delta >= 0 ? 'pos' : 'neg'}">${l.delta > 0 ? '+' : ''}${l.delta}</span></div>`).join('') || '<p class="muted">Nada por aqui ainda.</p>'}</div>`;
}
function venderHtml() {
  const c = state.config, a = state.admin || { codes: [], users: [] };
  const link = buyLink() || '(configure seu link abaixo)';
  const post = `🎬 Chegou o ${c.productName}!\n\nHistorinhas animadas com personagens que NÃO mudam de cena: mesmo rosto, mesmo cabelo, mesma roupa — travados do começo ao fim. 🔒\n\nVocê digita a ideia, a IA monta o roteiro, gera os vídeos, a legenda e até o comentário fixado.\n\n🎁 Comece grátis com ${c.freeCredits} créditos\n👑 Pro: ${money(c.proPrice)}/${c.proDays} dias com ${c.proCredits} créditos\n\nChama no link: ${link}`;
  const story = `Sua historinha com personagem mudando de cena? Nunca mais 😤🔒\n${c.productName}: turma travada, roteiro pronto e vídeo gerado.\n🎁 ${c.freeCredits} créditos grátis pra testar — link na bio!`;
  const whats = `Oi! 👋 Te apresento o ${c.productName}: uma IA que cria historinhas animadas com os personagens travados (não mudam de cena), roteiro, vídeo, legenda e comentário fixado.\n\n🎁 Teste grátis com ${c.freeCredits} créditos\n👑 Pro ${money(c.proPrice)}/${c.proDays} dias (${c.proCredits} créditos)\n\nQuer que eu te mande o link pra testar?`;
  window._shareTexts = { post, story, whats };
  return `${tabs()}
  <h2 style="font-size:30px">Vender sua IA 💰</h2>
  <p class="muted mb">Você vende o acesso à IA. Cliente paga via Pix/checkout, você entrega um código, ele ativa aqui dentro.</p>
  <div class="card mb" style="padding:26px"><h3>⚙️ Produto e preços</h3>
    <form id="configForm">
      <label>Nome do produto</label><input name="productName" value="${esc(c.productName)}">
      <label>Frase de venda</label><input name="tagline" value="${esc(c.tagline)}">
      <div class="grid">
        <div><label>Preço do Pro (R$)</label><input name="proPrice" type="number" step="0.01" value="${c.proPrice}"></div>
        <div><label>Dias do Pro</label><input name="proDays" type="number" value="${c.proDays}"></div>
        <div><label>Créditos do Pro</label><input name="proCredits" type="number" value="${c.proCredits}"></div>
        <div><label>Créditos grátis</label><input name="freeCredits" type="number" value="${c.freeCredits}"></div>
        <div><label>Custo por vídeo (créditos)</label><input name="costPerVideo" type="number" value="${c.costPerVideo}"></div>
      </div>
      <label>Link de checkout / pagamento</label><input name="checkoutLink" value="${esc(c.checkoutLink)}" placeholder="https://...">
      <label>WhatsApp de vendas (com DDD)</label><input name="whatsapp" value="${esc(c.whatsapp)}" placeholder="5521999999999">
      <button class="btn block mt" type="submit">💾 Salvar configurações</button>
    </form></div>
  <div class="card mb" style="padding:26px"><h3>🎟️ Gerar códigos de ativação</h3>
    <p class="muted">Gere, venda, entregue após o Pix. Cada código funciona uma vez.</p>
    <form id="codesForm"><div class="grid">
      <div><label>Quantidade</label><input name="qty" type="number" value="5" min="1" max="100"></div>
      <div><label>Créditos por código</label><input name="credits" type="number" value="${c.proCredits}"></div>
      <div><label>Dias de Pro por código</label><input name="proDays" type="number" value="${c.proDays}"></div></div>
      <button class="btn purple block mt" type="submit">🎟️ Gerar códigos</button></form>
    <div id="newCodes" class="mt"></div>
    ${a.codes.length ? `<h3 class="mt mb">Códigos recentes</h3><div class="ledger">${a.codes.slice(0, 15).map(x => `<div><code class="key">${esc(x.code)}</code><span>${x.credits} créditos · ${x.proDays}d Pro · ${x.usedBy ? 'usado' : 'livre'}</span></div>`).join('')}</div>` : ''}
  </div>
  <div class="card mb" style="padding:26px"><h3>👥 Clientes</h3>
    <div class="ledger">${a.users.map(x => `<div><span><b>${esc(x.name)}</b> · ${esc(x.email)} · ${x.plan}</span><span>🪙 ${x.credits}
      <button class="btn small ghost" onclick="adjustUser(${x.id})">+ créditos/Pro</button></span></div>`).join('')}</div></div>
  <div class="card" style="padding:26px"><h3>📣 Textos prontos pra anunciar</h3>
    <div class="row mt">
      <button class="btn small" onclick="copyText(window._shareTexts.post,'Texto de post copiado! 📋')">📋 Post</button>
      <button class="btn small purple" onclick="copyText(window._shareTexts.story,'Texto de story copiado! 📋')">📋 Story</button>
      <button class="btn small teal" onclick="copyText(window._shareTexts.whats,'Mensagem de WhatsApp copiada! 📋')">📋 WhatsApp</button>
    </div>
    <div class="prompt-box mt" style="background:#FFF7EA;color:#4A3A5E;font-family:inherit">${esc(post)}</div></div>`;
}
window.adjustUser = async userId => {
  const credits = parseInt(prompt('Quantos créditos adicionar? (0 para nenhum)', '30')) || 0;
  const proDays = parseInt(prompt('Quantos dias de Pro ativar? (0 para nenhum)', '30')) || 0;
  await api('/api/admin/adjust', { userId, credits, proDays });
  toast('Cliente atualizado! ✅'); state.admin = await api('/api/admin'); render();
};
async function loadHome() { if (state.user) { state.home = await api('/api/home'); state.user = state.home.user; state.config = state.home.config; state.demoMode = state.home.demoMode; } }
async function render() {
  renderTop();
  const t = state.tab;
  if (!state.user && ['criar', 'episodios', 'episodio', 'turma', 'planos', 'vender'].includes(t)) state.tab = 'cadastro';
  if (state.user && ['criar', 'episodios', 'turma', 'planos'].includes(state.tab)) await loadHome();
  if (state.tab === 'vender' && state.user && state.user.isAdmin) state.admin = await api('/api/admin');
  const views = { inicio: landing, login: () => authForm('login'), cadastro: () => authForm('cadastro'),
    criar: criarHtml, episodios: episodiosHtml, episodio: episodioHtml, turma: turmaHtml, planos: planosHtml, vender: venderHtml };
  app.innerHTML = (views[state.tab] || landing)();
  bindAuth(state.tab);
  const cf = $('#createForm');
  if (cf) cf.onsubmit = async e => {
    e.preventDefault();
    const btn = $('#createBtn'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Criando episódio…';
    try {
      const data = Object.fromEntries(new FormData(cf));
      const j = await api('/api/episodes', { theme: data.theme, sceneCount: +data.sceneCount });
      state.episode = j.episode; state.tab = 'episodio'; render(); window.scrollTo(0, 0);
      toast('Episódio criado! 🎉');
    } catch (err) { $('#createError').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; btn.disabled = false; btn.textContent = '✨ Criar episódio'; }
  };
  const chf = $('#charForm');
  if (chf) chf.onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(chf));
    if (data.id) data.id = +data.id; else delete data.id;
    await api('/api/characters', data); await loadHome(); toast('Personagem salvo e travado! 🔒'); render();
  };
  const rf = $('#redeemForm');
  if (rf) rf.onsubmit = async e => {
    e.preventDefault();
    try { const j = await api('/api/redeem', Object.fromEntries(new FormData(rf))); state.user = j.user; await loadHome(); toast(j.message); render(); }
    catch (err) { $('#redeemMsg').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
  };
  const cfg = $('#configForm');
  if (cfg) cfg.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(cfg));
    const j = await api('/api/admin/config', { config: { ...state.config, ...d } });
    state.config = j.config; toast('Configurações salvas! ✅'); render();
  };
  const cod = $('#codesForm');
  if (cod) cod.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(cod));
    const j = await api('/api/admin/codes', { qty: +d.qty, credits: +d.credits, proDays: +d.proDays });
    $('#newCodes').innerHTML = `<div class="alert ok">Códigos gerados! Copie e entregue após o pagamento:</div>
      <div class="ledger">${j.codes.map(x => `<div><code class="key">${esc(x.code)}</code><button class="btn small ghost" onclick="copyText('${esc(x.code)}','Código copiado! 🎟️')">Copiar</button></div>`).join('')}</div>`;
    state.admin = await api('/api/admin');
  };
}
$('#logoBtn').onclick = e => { e.preventDefault(); go('inicio'); };
(async () => {
  const j = await api('/api/public');
  state.config = j.config; state.demoMode = j.demoMode; state.user = j.user;
  document.title = j.config.productName;
  render();
})();
