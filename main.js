const { app, BrowserWindow, ipcMain, protocol, net, nativeImage, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { drawIcon } = require('./src/icone');
const pacote = require('./src/pacote');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {}

const APP_ID = 'com.rafaguiar.hubcopy';
const URL_FILTROS = 'https://github.com/rafaguiar-dev/hub-copy/releases/download/dados/filtros.hub';
const UPDATE_EVERY_MS = 4 * 60 * 60 * 1000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const UI = path.join(__dirname, 'ui');

let win = null;
const file = (nome) => path.join(app.getPath('userData'), nome);
const send = (ch, data) => win && !win.isDestroyed() && win.webContents.send(ch, data);

// ---------- filtros: o pacote que vem junto com o app, ou o mais novo baixado do GitHub ----------
let dados = null; // { salvo, atualizado, avatares, etiquetas, categorias, auto }
let mapa = new Map();

function usar(d) {
  dados = d;
  mapa = new Map(d.avatares.map((a) => [a.id, a]));
}

function lerPacote(arq) {
  try {
    return pacote.abrir(fs.readFileSync(arq));
  } catch {
    return null;
  }
}

function carregarLocal() {
  const embutido = app.isPackaged ? path.join(process.resourcesPath, 'filtros.hub') : path.join(__dirname, 'dados', 'filtros.hub');
  const opcoes = [lerPacote(file('filtros.hub')), lerPacote(embutido)].filter(Boolean);
  opcoes.sort((a, b) => (b.salvo || 0) - (a.salvo || 0));
  usar(opcoes[0] || { salvo: 0, atualizado: 0, avatares: [], etiquetas: {}, categorias: [], auto: {} });
}

let buscando = null;
function buscarFiltros() {
  if (buscando) return buscando;
  buscando = (async () => {
    try {
      const r = await net.fetch(`${URL_FILTROS}?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
      if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const novo = pacote.abrir(buf);
      if ((novo.salvo || 0) <= (dados?.salvo || 0)) return { ok: true, novos: false, salvo: dados.salvo };
      fs.writeFileSync(file('filtros.hub'), buf);
      usar(novo);
      send('dados:novos', { salvo: novo.salvo, total: novo.avatares.length });
      return { ok: true, novos: true, salvo: novo.salvo };
    } catch (e) {
      return { ok: false, erro: e.message, salvo: dados?.salvo || 0 };
    } finally {
      buscando = null;
    }
  })();
  return buscando;
}

// ---------- capas: baixadas do DreamFace, reduzidas e guardadas no PC ----------
let fila = 0;
const esperando = [];
async function limitar(fn) {
  if (fila >= 6) await new Promise((r) => esperando.push(r));
  fila++;
  try {
    return await fn();
  } finally {
    fila--;
    esperando.shift()?.();
  }
}

const baixar = (url) => limitar(async () => {
  const r = await net.fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://www.dreamfaceapp.com/' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`capa respondeu ${r.status}`);
  return { buf: Buffer.from(await r.arrayBuffer()), tipo: r.headers.get('content-type') || 'image/jpeg' };
});

async function capa(av, grande) {
  const pasta = file('capas');
  const arq = path.join(pasta, `${av.id}${grande ? '-g' : ''}.jpg`);
  try {
    return await fs.promises.readFile(arq);
  } catch {}
  const { buf } = await baixar(av.capa);
  let saida = buf;
  const img = nativeImage.createFromBuffer(buf);
  if (!img.isEmpty()) {
    const lg = grande ? 1080 : 360;
    const r = img.getSize().width > lg ? img.resize({ width: lg, quality: 'good' }) : img;
    saida = r.toJPEG(grande ? 88 : 80);
  }
  await fs.promises.mkdir(pasta, { recursive: true });
  await fs.promises.writeFile(arq, saida);
  return saida;
}

function nomeArquivo(av, ext) {
  const base = (av.nome || 'avatar').replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').trim().slice(0, 80) || 'avatar';
  return `${base} - ${av.id.slice(-6)}${ext}`;
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

// ---------- endereço hub://app/ : a tela e a "API" que ela usa (só leitura) ----------
protocol.registerSchemesAsPrivileged([
  { scheme: 'hub', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

async function atender(req) {
  const url = new URL(req.url);
  const p = decodeURIComponent(url.pathname);
  try {
    if (p === '/api/catalogo') {
      return json({ app: 'hub-copy', versao: app.getVersion(), atualizado: dados.atualizado || 0, salvo: dados.salvo || 0,
        avatares: dados.avatares, etiquetas: dados.etiquetas || {}, categorias: dados.categorias || [], auto: dados.auto || {} });
    }
    let m = p.match(/^\/api\/capa\/([A-Za-z0-9_-]{6,64})$/);
    if (m) {
      const av = mapa.get(m[1]);
      if (!av) return json({ erro: 'não achei' }, 404);
      const buf = await capa(av, url.searchParams.has('g'));
      return new Response(buf, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=31536000' } });
    }
    m = p.match(/^\/api\/baixar\/([A-Za-z0-9_-]{6,64})$/);
    if (m) {
      const av = mapa.get(m[1]);
      if (!av) return json({ erro: 'não achei' }, 404);
      const { buf, tipo } = await baixar(av.capa);
      const ext = /png/.test(tipo) ? '.png' : /webp/.test(tipo) ? '.webp' : '.jpg';
      const nome = nomeArquivo(av, ext);
      return new Response(buf, { headers: { 'Content-Type': tipo,
        'Content-Disposition': `attachment; filename="avatar${ext}"; filename*=UTF-8''${encodeURIComponent(nome)}` } });
    }
    if (p.startsWith('/api/')) return json({ erro: 'não existe nesta versão' }, 404);
    const alvo = path.resolve(UI, '.' + (p === '/' ? '/index.html' : p));
    if (!alvo.startsWith(UI + path.sep)) return new Response('não achei', { status: 404 });
    return net.fetch(pathToFileURL(alvo).toString());
  } catch (e) {
    return json({ erro: e.message }, 502);
  }
}

// ---------- janela (sem a barra do Windows: os botões ficam no topo do app) ----------
function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 900,
    minHeight: 560,
    title: 'HUB COPY',
    frame: false,
    backgroundColor: '#14120f',
    icon: drawIcon(64),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadURL('hub://app/index.html');
  win.once('ready-to-show', () => win.show());
  if (!app.isPackaged && process.env.HUB_PRINT) {
    // teste de dev: tira um print da tela e fecha
    setTimeout(async () => {
      if (process.env.HUB_PRINT_JS) console.log('[teste]', JSON.stringify(await win.webContents.executeJavaScript(process.env.HUB_PRINT_JS)));
      await new Promise((r) => setTimeout(r, 2500));
      fs.writeFileSync(process.env.HUB_PRINT, (await win.webContents.capturePage()).toPNG());
      app.quit();
    }, Number(process.env.HUB_PRINT_MS || 7000));
  }
  win.on('maximize', () => send('win:state', { max: true }));
  win.on('unmaximize', () => send('win:state', { max: false }));
  win.webContents.on('console-message', (e) => {
    const lvl = e.level ?? '';
    if (lvl === 'error' || lvl === 'warning' || lvl >= 2) console.log(`[tela] ${e.message}`);
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('hub://app/')) e.preventDefault();
  });
}

// ---------- atualização automática pelo GitHub ----------
let upd = { state: app.isPackaged && autoUpdater ? 'idle' : 'dev' };
let startupCheck = true;
const setUpd = (s) => {
  upd = { ...upd, ...s };
  send('update:state', upd);
};

function installNow() {
  setUpd({ state: 'installing' });
  setTimeout(() => autoUpdater.quitAndInstall(true, true), 900); // instala quieto e abre de novo
}

function setupUpdater() {
  if (upd.state === 'dev') return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => setUpd({ state: 'checking' }));
  autoUpdater.on('update-not-available', () => {
    startupCheck = false;
    setUpd({ state: 'none' });
  });
  autoUpdater.on('update-available', (info) => setUpd({ state: 'downloading', version: info.version, percent: 0, atStart: startupCheck }));
  autoUpdater.on('download-progress', (p) => setUpd({ percent: Math.round(p.percent || 0) }));
  autoUpdater.on('error', (e) => {
    startupCheck = false;
    console.log('[atualização]', e?.message);
    setUpd({ state: 'error' });
  });
  autoUpdater.on('update-downloaded', (info) => {
    // Na abertura já instala. Com a pessoa usando, pergunta antes.
    if (upd.atStart) return installNow();
    setUpd({ state: 'ready', version: info.version });
  });
  autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(() => (startupCheck = false), 60 * 1000);
  setInterval(() => {
    if (['idle', 'none', 'error'].includes(upd.state)) autoUpdater.checkForUpdates().catch(() => {});
    buscarFiltros();
  }, UPDATE_EVERY_MS);
}

// ---------- canais com a tela ----------
ipcMain.handle('win:min', () => win?.minimize());
ipcMain.handle('win:max', () => (win?.isMaximized() ? win.unmaximize() : win?.maximize()));
ipcMain.handle('win:close', () => win?.close());
ipcMain.handle('win:state', () => ({ max: Boolean(win?.isMaximized()) }));
ipcMain.handle('dados:info', () => ({ salvo: dados?.salvo || 0, total: dados?.avatares.length || 0, versao: app.getVersion() }));
ipcMain.handle('dados:buscar', () => buscarFiltros());
ipcMain.handle('update:get', () => upd);
ipcMain.handle('update:install', () => {
  if (upd.state === 'ready') installNow();
});

// ---------- início ----------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  app.whenReady().then(() => {
    app.setAppUserModelId(app.isPackaged ? APP_ID : process.execPath);
    carregarLocal();
    protocol.handle('hub', atender);
    session.defaultSession.on('will-download', (_e, item) => {
      item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
    });
    createWindow();
    setupUpdater();
    buscarFiltros();
  });
  app.on('window-all-closed', () => app.quit());
}
