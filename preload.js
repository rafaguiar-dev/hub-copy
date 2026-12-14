const { contextBridge, ipcRenderer } = require('electron');

const on = (ch) => (fn) => ipcRenderer.on(ch, (_e, data) => fn(data));

contextBridge.exposeInMainWorld('hub', {
  // janela sem a barra do Windows
  winMin: () => ipcRenderer.invoke('win:min'),
  winMax: () => ipcRenderer.invoke('win:max'),
  winClose: () => ipcRenderer.invoke('win:close'),
  winState: () => ipcRenderer.invoke('win:state'),
  onWinState: on('win:state'),

  // filtros (lista + etiquetas) baixados do GitHub
  dadosInfo: () => ipcRenderer.invoke('dados:info'),
  buscarDados: () => ipcRenderer.invoke('dados:buscar'),
  onDadosNovos: on('dados:novos'),

  // atualização do app pelo GitHub
  getUpdate: () => ipcRenderer.invoke('update:get'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateState: on('update:state'),
});
