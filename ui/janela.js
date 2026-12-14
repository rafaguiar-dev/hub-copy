'use strict';
/* Só no app instalado: botões da janela no topo, filtros vindos do GitHub e aviso de versão nova. */
(() => {
  const hub = window.hub;
  if (!hub) return;
  document.body.classList.add('app');

  // ---- janela
  const MAX = '<svg viewBox="0 0 12 12"><rect x="2.5" y="2.5" width="7" height="7" rx="1"/></svg>';
  const REST = '<svg viewBox="0 0 12 12"><rect x="2" y="4" width="6" height="6" rx="1"/><path d="M4 4V2.6c0-.3.3-.6.6-.6H9.4c.3 0 .6.3.6.6v4.8c0 .3-.3.6-.6.6H8"/></svg>';
  const icone = (max) => { $('wMax').innerHTML = max ? REST : MAX; $('wMax').title = max ? 'Restaurar' : 'Maximizar'; };
  $('wMin').onclick = () => hub.winMin();
  $('wMax').onclick = () => hub.winMax();
  $('wClose').onclick = () => hub.winClose();
  hub.winState().then((s) => icone(s.max));
  hub.onWinState((s) => icone(s.max));
  document.querySelector('.topo').addEventListener('dblclick', (ev) => {
    if (!ev.target.closest('button, input, select, label, a')) hub.winMax();
  });

  // Ctrl+F vai pra busca (como no navegador)
  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'f') { ev.preventDefault(); $('busca').focus(); $('busca').select(); }
  });

  // ---- filtros
  const quando = (s) => s ? new Date(s * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  async function info() {
    const d = await hub.dadosInfo();
    $('estadoLista').textContent = d.salvo ? `Filtros de ${quando(d.salvo)}` : 'Sem filtros ainda';
    $('estadoLista').title = `HUB COPY ${d.versao}`;
  }
  $('btRecarregar').onclick = async () => {
    const b = $('btRecarregar');
    if (b.classList.contains('girando')) return;
    b.classList.add('girando');
    const r = await hub.buscarDados();
    b.classList.remove('girando');
    if (!r.ok) toast('Sem conexão com o GitHub agora. Tente de novo daqui a pouco.');
    else if (!r.novos) toast('Os filtros já estão em dia');
    info();
  };
  hub.onDadosNovos(async () => {
    await window.carregar();
    info();
    toast('Filtros atualizados');
  });
  info();

  // ---- versão nova do app
  const barra = $('atualiza');
  function mostrar(u) {
    if (u.state === 'downloading') {
      barra.hidden = false;
      barra.innerHTML = `<span class="giro"></span> Baixando a versão ${u.version || 'nova'}… ${u.percent || 0}%`;
    } else if (u.state === 'ready') {
      barra.hidden = false;
      barra.innerHTML = `Versão ${u.version} pronta <button class="botao" id="btInstalar">Reiniciar e atualizar</button>`;
      $('btInstalar').onclick = () => hub.installUpdate();
    } else if (u.state === 'installing') {
      barra.hidden = false;
      barra.innerHTML = '<span class="giro"></span> Instalando a versão nova…';
    } else barra.hidden = true;
  }
  hub.onUpdateState(mostrar);
  hub.getUpdate().then(mostrar);
})();
