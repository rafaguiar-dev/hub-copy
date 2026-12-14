# HUB COPY

Vitrine dos avatares da operação. O copy abre o app, filtra (sexo, idade, cenário, o que a pessoa tem na mão, roupa…),
escolhe o avatar e baixa a imagem ou copia o código pra mandar pro editor.

O app só mostra. Ninguém muda nada por ele, e ele não entra em conta nenhuma.

## Instalar

Baixe o `HUB-COPY-Setup-x.y.z.exe` da [última versão](https://github.com/rafaguiar-dev/hub-copy/releases/latest) e abra.
Na primeira vez o Windows pode avisar "O Windows protegeu o computador": clique em **Mais informações** e
**Executar assim mesmo** (o app não tem certificado pago).

Depois disso ele se atualiza sozinho: ao abrir, se tiver versão nova, baixa, instala e abre de novo.

## Rodar e mexer

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```
npm install
npm run filtros    # baixa a lista de avatares (dados/filtros.hub)
npm start          # abre o app
```

| Comando            | O que faz                                                                    |
| ------------------ | ---------------------------------------------------------------------------- |
| `npm start`        | Abre o app a partir do código                                                |
| `npm run filtros`  | Baixa a lista de avatares pra `dados/filtros.hub`                            |
| `npm run icone`    | Gera `build/icon.ico` e `build/icon.png` a partir de `src/icone.js`          |
| `npm run dist`     | Gera o instalador em `dist/` sem publicar                                    |
| `npm run publicar` | Gera o instalador e cria a versão no GitHub (precisa do `gh` logado)         |

Pra lançar uma versão: suba `version` no `package.json`, faça o commit e rode `npm run publicar "o que mudou"`.
Quem tem o app recebe sozinho na próxima vez que abrir.

## Como funciona

```
main.js         processo principal: janela, endereço hub://app/, capas, filtros e atualização
preload.js      a ponte entre a tela e o main (window.hub)
src/pacote.js   abre o arquivo da lista de avatares (.hub)
src/icone.js    desenha o ícone do app
ui/             a tela (HTML, CSS e JS puros, sem framework)
  index.html, app.js, estilo.css   vitrine, filtros e janela do avatar
  janela.js, janela.css            botões da janela, busca de filtros e aviso de versão nova
scripts/        icone, baixar-filtros e publicar
build/          ícone usado pelo instalador
```

**A tela** é servida pelo próprio app em `hub://app/`. Ela chama uma "API" só de leitura que o `main.js` responde:

- `GET /api/catalogo`: a lista de avatares com as etiquetas e as opções de filtro
- `GET /api/capa/<id>` (e `?grande=1`): a capa do avatar, baixada do DreamFace, reduzida e guardada no PC
- `GET /api/baixar/<id>`: a imagem original, com o nome do avatar no arquivo

Qualquer outra rota responde 404. A tela não tem rota pra gravar nada.

**A lista de avatares** com as etiquetas vem pronta do GitHub. O app busca a mais nova ao abrir, a cada 4 horas
e no botão de buscar no topo.

**As capas** ficam em `%APPDATA%\HUB COPY\capas`. As imagens vêm do servidor de imagens do DreamFace, que não pede
login.

**A janela** não tem a barra do Windows: o topo da tela faz esse papel (arrastar, minimizar, maximizar, fechar) e
dá pra maximizar com dois cliques no topo.

**A atualização** usa o `electron-updater` com as releases deste repositório: baixa a versão nova em segundo plano
e, se achar no começo, já instala e reabre. Se achar com o app em uso, mostra um aviso pra instalar quando quiser.

## Teste rápido sem clicar

Com o app rodando do código (não no instalado), dá pra tirar um print e fechar:

```
HUB_PRINT=print.png HUB_PRINT_MS=4000 HUB_PRINT_JS="document.title" npx electron .
```

`HUB_PRINT_JS` roda na tela e o resultado sai no terminal como `[teste] ...`. Se o app instalado estiver aberto, o de
teste não abre (só pode um por vez); passe `--user-data-dir=<pasta de teste>` no fim pra rodar os dois juntos.

## Mac

O `package.json` já tem a configuração de Mac (`dmg`), mas o instalador precisa ser gerado num Mac. Sem a conta
de desenvolvedor da Apple, o Mac avisa na primeira vez que o app abre e a atualização automática não funciona.
