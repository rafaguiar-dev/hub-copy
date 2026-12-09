'use strict';
/* HUB COPY — vitrine dos avatares do DreamFace. Copys: ver, filtrar, baixar, copiar código.
   Devs (modo Organizar): selecionar vários e marcar etiquetas. */

const $ = (id) => document.getElementById(id);
const LOTE = 150;                                  // capas desenhadas por vez (rolagem infinita)

const E = {
  avatares: [], etiquetas: {}, categorias: [], atualizado: 0, auto: {},
  semTarja: localStorage.getItem('hub-semTarja') === '1', semRep: localStorage.getItem('hub-semRep') === '1',
  filtros: {},                                     // chave do grupo → Set de valores marcados
  busca: '', ordem: 'novos', dev: false,
  lista: [], mostrados: 0,
  sel: new Set(), ultimo: -1,
  aberto: -1,
};

// ------------------------------------------------------------------------------------------ utilidades ---
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = (n) => n.toLocaleString('pt-BR');
const fmtData = (s, hora) => s ? new Date(s * 1000).toLocaleString('pt-BR', hora
  ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
  : { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), 1800);
}

async function api(caminho, corpo) {
  const r = await fetch(caminho, corpo ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
  } : undefined);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || `erro ${r.status}`);
  return d;
}

const et = (a) => E.etiquetas[a.id] || {};
const nomeDe = (a) => a.nome || 'Sem nome';
/* Tarja preta: a análise das capas achou faixa preta grande, ou o nome diz "tarja". */
const temTarja = (a) => !!(E.auto[a.id]?.tarja || /tarja/i.test(a.nome));
/* Repetido: outra capa quase igual já representa o grupo (a análise escolhe a melhor de cada grupo). */
const repetido = (a) => { const g = E.auto[a.id]?.grupo; return !!g && g !== a.id; };

function formato(a) {
  if (!a.largura || !a.altura) return 'Vertical';
  const r = a.largura / a.altura;
  return r < 0.9 ? 'Vertical' : r > 1.1 ? 'Horizontal' : 'Quadrado';
}

// ------------------------------------------------------------------------------- grupos de filtro ---
/* Cada grupo sabe tirar os valores de um avatar. Categorias vêm do servidor (editáveis); o resto é automático. */
function grupos() {
  const g = E.categorias.map((c) => ({
    chave: c.chave, nome: c.nome, opcoes: c.opcoes, cat: c,
    valores: (a) => { const v = et(a)[c.chave]; return v == null ? [] : Array.isArray(v) ? v : [v]; },
  }));
  g.push({ chave: 'livres', nome: 'Etiquetas livres', livre: true, valores: (a) => et(a).livres || [] });
  g.push({ chave: 'formato', nome: 'Formato', opcoes: ['Vertical', 'Horizontal', 'Quadrado'], valores: (a) => [formato(a)] });
  if (E.dev) {
    g.push({ chave: 'situacao', nome: 'Situação (dev)', opcoes: ['Sem etiqueta', 'Com etiqueta', 'Escondidos'],
      valores: (a) => {
        const e = et(a);
        const tem = Object.keys(e).some((k) => k !== 'escondido' && k !== 'nota');
        return [tem ? 'Com etiqueta' : 'Sem etiqueta', ...(e.escondido ? ['Escondidos'] : [])];
      } });
  }
  return g;
}

function textoBusca(a) {
  const e = et(a);
  const partes = [a.nome, a.id];
  for (const v of Object.values(e)) partes.push(Array.isArray(v) ? v.join(' ') : v);
  return semAcento(partes.join(' '));
}

/* Avatares que passam em todos os filtros, menos (opcional) o grupo `exceto` — serve pra contar cada opção. */
function filtrar(gs, exceto) {
  const termos = semAcento(E.busca).split(/\s+/).filter(Boolean);
  const ativos = gs.filter((g) => g.chave !== exceto && E.filtros[g.chave]?.size);
  return E.avatares.filter((a) => {
    if (!E.dev && et(a).escondido) return false;
    if (E.semTarja && temTarja(a)) return false;
    if (E.semRep && repetido(a)) return false;
    for (const g of ativos) {
      const vs = g.valores(a);
      if (!vs.some((v) => E.filtros[g.chave].has(v))) return false;
    }
    if (termos.length) {
      const t = a._busca || (a._busca = textoBusca(a));
      if (!termos.every((x) => t.includes(x))) return false;
    }
    return true;
  });
}

function ordenar(l) {
  if (E.ordem === 'antigos') return l.sort((a, b) => a.criado - b.criado);
  if (E.ordem === 'nome') return l.sort((a, b) => (!a.nome) - (!b.nome) || a.nome.localeCompare(b.nome, 'pt-BR'));
  return l.sort((a, b) => b.criado - a.criado);
}

// -------------------------------------------------------------------------------------------- filtros ---
function desenharFiltros() {
  const gs = grupos();
  const html = [];
  for (const g of gs) {
    const base = filtrar(gs, g.chave);
    const cont = new Map();
    for (const a of base) for (const v of g.valores(a)) cont.set(v, (cont.get(v) || 0) + 1);
    let opcoes = g.opcoes ? [...g.opcoes] : [...cont.keys()].sort((x, y) => cont.get(y) - cont.get(x)).slice(0, 40);
    const marcados = E.filtros[g.chave] || new Set();
    if (!marcados.size && !E.avatares.some((a) => g.valores(a).length)) continue;  // grupo que ninguém usa ainda
    for (const m of marcados) if (!opcoes.includes(m)) opcoes.push(m);      // opção marcada sempre aparece
    if (!opcoes.length) continue;
    html.push(`<div class="grupo"><h4>${esc(g.nome)}${marcados.size ? `<span class="n">${marcados.size}</span>` : ''}</h4><div class="chips">`);
    for (const o of opcoes) {
      const n = cont.get(o) || 0;
      html.push(`<button class="chip${marcados.has(o) ? ' on' : ''}${n ? '' : ' zero'}" data-g="${esc(g.chave)}" data-v="${esc(o)}">${esc(o)}<span class="q">${fmtN(n)}</span></button>`);
    }
    html.push('</div></div>');
  }
  $('grupos').innerHTML = html.join('');
}

$('grupos').addEventListener('click', (ev) => {
  const b = ev.target.closest('.chip');
  if (!b) return;
  const s = E.filtros[b.dataset.g] || (E.filtros[b.dataset.g] = new Set());
  s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v);
  aplicar();
});

for (const [id, chave, ls] of [['semTarja', 'semTarja', 'hub-semTarja'], ['semRepetidos', 'semRep', 'hub-semRep']]) {
  $(id).checked = E[chave];
  $(id).addEventListener('change', (ev) => { E[chave] = ev.target.checked; localStorage.setItem(ls, E[chave] ? '1' : ''); aplicar(); });
}

$('limpar').addEventListener('click', () => { E.filtros = {}; E.busca = ''; $('busca').value = ''; aplicar(); });

// ---------------------------------------------------------------------------------------------- grade ---
function resumoTags(a) {
  const e = et(a);
  return [e.sexo, e.idade && e.idade.replace(/\s*\(.*\)/, ''), e.cenario].filter(Boolean).join(' · ');
}

function cartao(a, i) {
  const e = et(a);
  const f = formato(a);
  const selo = (f === 'Horizontal' ? '<span class="formato">16:9</span>' : f === 'Quadrado' ? '<span class="formato">1:1</span>' : '') +
    (temTarja(a) ? '<span class="formato tarja">tarja</span>' : '');
  return `<div class="card${f === 'Horizontal' ? ' deitado' : ''}${E.sel.has(a.id) ? ' sel' : ''}${e.escondido ? ' escondido' : ''}" data-i="${i}" data-id="${a.id}">
    <div class="img"><img loading="lazy" decoding="async" src="/api/capa/${a.id}" alt="">${selo}
      <a class="baixa" href="/api/baixar/${a.id}" download title="Baixar imagem" aria-label="Baixar imagem">⤓</a>
      <span class="check"></span></div>
    <div class="info"><div class="nome${a.nome ? '' : ' sem'}">${esc(nomeDe(a))}</div>
      <div class="tags">${esc(resumoTags(a))}${e.escondido ? ' · escondido' : ''}</div></div></div>`;
}

function desenharMais() {
  const fim = Math.min(E.lista.length, E.mostrados + LOTE);
  if (fim <= E.mostrados) return;
  const html = [];
  for (let i = E.mostrados; i < fim; i++) html.push(cartao(E.lista[i], i));
  $('grade').insertAdjacentHTML('beforeend', html.join(''));
  E.mostrados = fim;
}

new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting)) desenharMais(); }, { rootMargin: '1200px' })
  .observe($('mais'));

// imagem que carregou aparece suave; a que falhou mostra aviso
$('grade').addEventListener('load', (ev) => { if (ev.target.tagName === 'IMG') ev.target.classList.add('ok'); }, true);
$('grade').addEventListener('error', (ev) => {
  if (ev.target.tagName !== 'IMG') return;
  ev.target.insertAdjacentHTML('afterend', '<span class="falhou">sem capa</span>');
}, true);

function aplicar() {
  const gs = grupos();
  E.lista = ordenar(filtrar(gs));
  E.mostrados = 0;
  $('grade').innerHTML = '';
  desenharMais();
  desenharFiltros();
  const vis = E.dev ? E.avatares.length : E.avatares.filter((a) => !et(a).escondido).length;
  $('contagem').innerHTML = `<b>${fmtN(E.lista.length)}</b> de ${fmtN(vis)} avatares`;
  $('qTarja').textContent = fmtN(E.avatares.filter(temTarja).length);
  $('qRep').textContent = fmtN(E.avatares.filter(repetido).length);
  const vazio = $('vazio');
  if (!E.avatares.length) {
    vazio.hidden = false;
    vazio.innerHTML = 'Os avatares ainda não chegaram.<br>Confira a internet e clique em buscar de novo, no canto de cima.';
  } else if (!E.lista.length) {
    vazio.hidden = false;
    vazio.innerHTML = 'Nenhum avatar com esses filtros. <button class="link" onclick="document.getElementById(\'limpar\').click()">Limpar filtros</button>';
  } else vazio.hidden = true;
}

$('grade').addEventListener('click', (ev) => {
  if (ev.target.closest('.baixa')) return;                       // o link de baixar faz o dele
  const c = ev.target.closest('.card');
  if (!c) return;
  const i = +c.dataset.i;
  if (!E.dev) return abrir(i);
});
$('grade').addEventListener('dblclick', (ev) => {
  const c = ev.target.closest('.card');
  if (c && E.dev) abrir(+c.dataset.i);
});

// --------------------------------------------------------------------------------------- abrir avatar ---
function abrir(i) {
  const a = E.lista[i];
  if (!a) return;
  E.aberto = i;
  const img = $('modalImg');
  img.src = `/api/capa/${a.id}`;                                  // a miniatura já está no cache: aparece na hora
  const grande = new Image();
  grande.onload = () => { if (E.aberto === i) img.src = grande.src; };
  grande.src = `/api/capa/${a.id}?g=1`;
  $('modalNome').textContent = nomeDe(a);
  $('modalMeta').textContent = `${formato(a)}${a.largura ? ` ${a.largura}×${a.altura}` : ''}` +
    `${temTarja(a) ? ' · com tarja preta' : ''} · adicionado em ${fmtData(a.criado)}`;
  const e = et(a);
  const html = [];
  for (const c of E.categorias) {
    const v = e[c.chave];
    const vs = v == null ? [] : Array.isArray(v) ? v : [v];
    if (vs.length) html.push(`<div class="grupo"><h4>${esc(c.nome)}</h4><div class="chips">${vs.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>`);
  }
  if (e.livres?.length) html.push(`<div class="grupo"><h4>Etiquetas</h4><div class="chips">${e.livres.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>`);
  if (!html.length) html.push('<p class="dica">Ainda sem etiquetas.</p>');
  $('modalEtiquetas').innerHTML = html.join('');
  $('baixar').href = `/api/baixar/${a.id}`;
  $('modal').hidden = false;
}

function codigo(a) { return a.nome ? `${a.nome} (ID ${a.id})` : `ID ${a.id}`; }

$('copiar').addEventListener('click', async () => {
  const a = E.lista[E.aberto];
  if (!a) return;
  try { await navigator.clipboard.writeText(codigo(a)); toast('Código copiado'); } catch { prompt('Copie o código:', codigo(a)); }
});
$('baixar').addEventListener('click', () => toast('Baixando…'));
$('modalFechar').addEventListener('click', () => { $('modal').hidden = true; E.aberto = -1; });
$('ant').addEventListener('click', () => abrir(Math.max(0, E.aberto - 1)));
$('prox').addEventListener('click', () => abrir(Math.min(E.lista.length - 1, E.aberto + 1)));
for (const m of document.querySelectorAll('.modal')) {
  m.addEventListener('click', (ev) => { if (ev.target === m) { m.hidden = true; E.aberto = -1; } });
}
document.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', () => { $(b.dataset.fechar).hidden = true; }));
document.addEventListener('keydown', (ev) => {
  if (!$('modal').hidden) {
    if (ev.key === 'Escape') $('modalFechar').click();
    if (ev.key === 'ArrowLeft') $('ant').click();
    if (ev.key === 'ArrowRight') $('prox').click();
    return;
  }
  if (ev.key === 'Escape') document.querySelectorAll('.modal').forEach((m) => { m.hidden = true; });
  if (ev.key === '/' && document.activeElement !== $('busca')) { ev.preventDefault(); $('busca').focus(); }
});


// -------------------------------------------------------------------------------------- topo e início ---
let tBusca;
$('busca').addEventListener('input', (ev) => {
  clearTimeout(tBusca);
  tBusca = setTimeout(() => { E.busca = ev.target.value; aplicar(); }, 150);
});
$('ordem').addEventListener('change', (ev) => { E.ordem = ev.target.value; aplicar(); });
function tamanho(t) {
  document.body.classList.remove('tam-p', 'tam-g');
  if (t !== 'm') document.body.classList.add('tam-' + t);
  document.querySelectorAll('.tam button').forEach((b) => b.classList.toggle('ativo', b.dataset.tam === t));
  localStorage.setItem('hub-tam', t);
}
document.querySelectorAll('.tam button').forEach((b) => b.addEventListener('click', () => tamanho(b.dataset.tam)));

async function carregar() {
  try {
    const d = await api('/api/catalogo');
    Object.assign(E, { avatares: d.avatares, etiquetas: d.etiquetas || {}, categorias: d.categorias || [],
      atualizado: d.atualizado, auto: d.auto || {} });
    aplicar();
    return d;
  } catch (e) {
    $('contagem').textContent = 'erro';
    $('vazio').hidden = false;
    $('vazio').textContent = 'Não consegui abrir o catálogo: ' + e.message;
  }
}


tamanho(localStorage.getItem('hub-tam') || 'm');
window.carregar = carregar;
carregar();
