// Gera dados/filtros.hub (embaralhado) a partir do filtros.hubcopy da versão de dev e, com --enviar,
// manda pro GitHub (versão "dados", que não é release do app). Quem tem o app recebe ao abrir ou no botão de buscar.
// Rodar: node scripts/publicar-filtros.js [--enviar]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');
const { embaralhar, abrir } = require('../src/pacote');

const raiz = path.join(__dirname, '..');
const origem = path.join(raiz, '..', 'filtros.hubcopy');
const saida = path.join(raiz, 'dados', 'filtros.hub');
const REPO = 'rafaguiar-dev/hub-copy';

const p = JSON.parse(zlib.gunzipSync(fs.readFileSync(origem)).toString('utf8'));
const etiquetas = p.etiquetas || {};
const escondido = (id) => Boolean(etiquetas[id]?.escondido);

// Só o que a vitrine usa. Avatar escondido pelos devs nem vai no pacote.
const avatares = (p.catalogo?.avatares || []).filter((a) => !escondido(a.id))
  .map(({ id, nome, tipo, capa, largura, altura, criado }) => ({ id, nome, tipo, capa, largura, altura, criado }));
const ids = new Set(avatares.map((a) => a.id));
const eti = {};
for (const [id, e] of Object.entries(etiquetas)) {
  if (!ids.has(id)) continue;
  const { escondido: _x, nota: _n, ...resto } = e;
  if (Object.keys(resto).length) eti[id] = resto;
}
const auto = {};
for (const [id, v] of Object.entries(p.analise || {})) {
  if (!ids.has(id) || !(v.tarja || v.grupo)) continue;
  auto[id] = { ...(v.tarja ? { tarja: true } : {}), ...(v.grupo ? { grupo: v.grupo } : {}) };
}
const slim = { formato: 1, salvo: Math.floor(p.salvo || Date.now() / 1000), atualizado: p.catalogo?.atualizado || 0,
  avatares, etiquetas: eti, categorias: p.categorias || [], auto };

const buf = embaralhar(slim);
abrir(buf); // confere que abre
fs.mkdirSync(path.dirname(saida), { recursive: true });
fs.writeFileSync(saida, buf);
console.log(`filtros.hub: ${avatares.length} avatares, ${Object.keys(eti).length} etiquetados, ${(buf.length / 1024).toFixed(0)} KB`);

if (process.argv.includes('--enviar')) {
  const gh = (...args) => execFileSync('gh', args, { cwd: raiz, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  let existe = true;
  try { gh('release', 'view', 'dados', '--repo', REPO); } catch { existe = false; }
  if (existe) gh('release', 'upload', 'dados', saida, '--clobber', '--repo', REPO);
  else gh('release', 'create', 'dados', saida, '--repo', REPO, '--prerelease', '--title', 'Filtros',
    '--notes', 'Lista e filtros que o app baixa sozinho. Não é uma versão do app.');
  console.log('Filtros enviados. Quem tem o app recebe ao abrir (ou no botão de buscar, no topo).');
}
