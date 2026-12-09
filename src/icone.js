const { nativeImage } = require('electron');

// Ícone do HUB COPY desenhado em código: quadrado arredondado dourado com a silhueta de uma pessoa.
function drawIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 4; // amostras por lado (borda lisa)
  const rad = size * 0.24;
  const inTile = (x, y) => {
    const qx = Math.max(Math.abs(x - size / 2) - (size / 2 - rad), 0);
    const qy = Math.max(Math.abs(y - size / 2) - (size / 2 - rad), 0);
    return Math.hypot(qx, qy) <= rad;
  };
  const inPessoa = (u, v) => {
    if (Math.hypot(u - 0.5, v - 0.375) <= 0.145) return true; // cabeça
    const bx = (u - 0.5) / 0.3, by = (v - 0.9) / 0.29; // ombros
    return bx * bx + by * by <= 1 && v <= 0.8;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let tile = 0, glyph = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS, py = y + (sy + 0.5) / SS;
          if (!inTile(px, py)) continue;
          tile++;
          if (inPessoa(px / size, py / size)) glyph++;
        }
      }
      const t = (x + y) / (2 * size); // degradê na diagonal: ouro claro → ouro
      let R = 247 + (222 - 247) * t, G = 206 + (156 - 206) * t, B = 120 + (52 - 120) * t;
      const g = glyph / Math.max(tile, 1);
      R += (22 - R) * g; G += (19 - G) * g; B += (15 - B) * g;
      const i = (y * size + x) * 4;
      buf[i] = Math.round(B);
      buf[i + 1] = Math.round(G);
      buf[i + 2] = Math.round(R);
      buf[i + 3] = Math.round((tile / (SS * SS)) * 255);
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

module.exports = { drawIcon };
