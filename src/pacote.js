// Pacote de filtros (filtros.hub): lista de avatares + etiquetas + categorias, compactado e embaralhado.
// É uma trava, não um cofre: quem achar o arquivo no GitHub não lê de cara, mas a chave está no código.
const crypto = require('crypto');
const zlib = require('zlib');

const MAGICO = Buffer.from('HUB1');
const CHAVE = crypto.createHash('sha256').update('hub-copy|filtros|v1|trava-nao-cofre').digest();

function embaralhar(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', CHAVE, iv);
  const corpo = Buffer.concat([c.update(zlib.gzipSync(Buffer.from(JSON.stringify(obj)), { level: 9 })), c.final()]);
  return Buffer.concat([MAGICO, iv, c.getAuthTag(), corpo]);
}

function abrir(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 40 || !buf.subarray(0, 4).equals(MAGICO)) throw new Error('pacote inválido');
  const d = crypto.createDecipheriv('aes-256-gcm', CHAVE, buf.subarray(4, 16));
  d.setAuthTag(buf.subarray(16, 32));
  const gz = Buffer.concat([d.update(buf.subarray(32)), d.final()]);
  const obj = JSON.parse(zlib.gunzipSync(gz).toString('utf8'));
  if (!Array.isArray(obj?.avatares)) throw new Error('pacote sem avatares');
  return obj;
}

module.exports = { embaralhar, abrir };
