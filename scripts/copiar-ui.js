// Monta a tela do app (pasta ui/) a partir da tela de dev (../ui), tirando tudo que é só de dev:
//   HTML <!--<dev>--> ... <!--</dev>-->  e  JS /*<dev>*/ ... /*</dev>*/  saem;
//   HTML <!--<app> ... </app>-->  e  JS /*<app> ... </app>*/  entram.
// Junta também os arquivos de janela/ (botões da janela, filtros do GitHub, versão nova).
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const origem = path.join(raiz, '..', 'ui');
const destino = path.join(raiz, 'ui');

const limpar = (txt) => txt
  .replace(/[ \t]*<!--<dev>-->[\s\S]*?<!--<\/dev>-->[ \t]*\r?\n?/g, '')
  .replace(/<!--<app>([\s\S]*?)<\/app>-->/g, '$1')
  .replace(/[ \t]*\/\*<dev>\*\/[\s\S]*?\/\*<\/dev>\*\/[ \t]*\r?\n?/g, '')
  .replace(/\/\*<app>([\s\S]*?)<\/app>\*\//g, '$1');

// o que não pode sobrar na versão de usuário
const PROIBIDO = ['/api/etiquetas', '/api/categorias', '/api/conta', '/api/atualizar', 'modoDev', 'painel', 'entrarDF', '<dev>', '<app>'];

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });
for (const nome of fs.readdirSync(origem)) {
  const de = path.join(origem, nome);
  if (!fs.statSync(de).isFile()) continue;
  if (/\.(html|js|css)$/.test(nome)) {
    const txt = limpar(fs.readFileSync(de, 'utf8'));
    if (/\.(html|js)$/.test(nome)) {
      const achou = PROIBIDO.filter((p) => txt.includes(p));
      if (achou.length) throw new Error(`${nome} ainda tem coisa de dev: ${achou.join(', ')}`);
    }
    fs.writeFileSync(path.join(destino, nome), txt);
  } else fs.copyFileSync(de, path.join(destino, nome));
}
for (const nome of fs.readdirSync(path.join(raiz, 'janela'))) {
  fs.copyFileSync(path.join(raiz, 'janela', nome), path.join(destino, nome));
}
console.log('tela de usuário montada em ui/');
