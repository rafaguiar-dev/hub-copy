// Gera build/icon.ico e build/icon.png a partir do ícone desenhado em código.
// Rodar: npm run icone
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const { drawIcon } = require('../src/icone');

app.whenReady().then(() => {
  const out = path.join(__dirname, '..', 'build');
  fs.mkdirSync(out, { recursive: true });
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const pngs = sizes.map((s) => drawIcon(s).toPNG());
  // .ico com PNG dentro de cada tamanho
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s >= 256 ? 0 : s, e);
    head.writeUInt8(s >= 256 ? 0 : s, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(pngs[i].length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += pngs[i].length;
  });
  fs.writeFileSync(path.join(out, 'icon.ico'), Buffer.concat([head, ...pngs]));
  fs.writeFileSync(path.join(out, 'icon.png'), drawIcon(512).toPNG());
  console.log('ícones gerados em build/');
  app.quit();
});
