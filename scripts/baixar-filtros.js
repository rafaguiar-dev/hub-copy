// Baixa os filtros publicados (versão "dados" do GitHub) para dados/filtros.hub.
// O instalador leva essa cópia, então o app abre com a lista mesmo antes de buscar a mais nova.
// Rodar: npm run filtros
const fs = require('fs');
const path = require('path');
const { abrir } = require('../src/pacote');

const URL = 'https://github.com/rafaguiar-dev/hub-copy/releases/download/dados/filtros.hub';
const saida = path.join(__dirname, '..', 'dados', 'filtros.hub');

(async () => {
  const r = await fetch(URL);
  if (!r.ok) throw new Error(`não consegui baixar os filtros (HTTP ${r.status})`);
  const buf = Buffer.from(await r.arrayBuffer());
  const d = abrir(buf); // confere se abre antes de gravar
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, buf);
  console.log(`dados/filtros.hub: ${d.avatares.length} avatares, ${Math.round(buf.length / 1024)} KB`);
})().catch((e) => { console.error(e.message); process.exit(1); });
