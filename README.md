# HUB COPY

Vitrine dos avatares da operação. O copy abre o app, filtra (sexo, idade, cenário, o que a pessoa tem na mão, roupa…),
escolhe o avatar e baixa a imagem ou copia o código pra mandar pro editor.

O app só mostra. Ninguém muda nada por ele.

## Instalar

Baixe o `HUB-COPY-Setup-x.y.z.exe` da [última versão](https://github.com/rafaguiar-dev/hub-copy/releases/latest) e abra.
Depois disso ele se atualiza sozinho: ao abrir, se tiver versão nova, baixa, instala e abre de novo.

Os filtros chegam separados da versão do app: o app busca ao abrir e no botão de buscar, no topo.

## Desenvolvimento

```
npm install
npm start          # monta a tela (ui/) e abre o app
npm run icone      # gera build/icon.ico e build/icon.png
npm run publicar   # gera o instalador e cria a versão no GitHub (suba "version" no package.json antes)
```

A pasta `ui/` é gerada a partir da tela de dev, sem as partes de organizar; não edite ela direto.
