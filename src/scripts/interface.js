/* A interface: o fio do cabeçalho, o menu e a procura (dois <dialog>), o aviso do topo, a ligação do
   Instagram (a conversa na app, no telemóvel), a galeria das fichas (fotografias e vídeo), as pastilhas da
   loja (a página não volta ao topo quando se muda de categoria) e as entradas ao descer. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- cabeçalho
  var topo = document.getElementById('topo');
  function sombra() { if (topo) topo.classList.toggle('com-sombra', window.scrollY > 8); }
  window.addEventListener('scroll', sombra, { passive: true });
  sombra();

  // ---------------------------------------------------------------- aviso do topo (esconde-se no dia seguinte)
  document.querySelectorAll('.aviso[data-ate]').forEach(function (a) {
    var hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
    if (hoje > a.getAttribute('data-ate')) a.hidden = true;
  });

  // ---------------------------------------------------------------- dialogs (menu e procura)
  function ligarDialogo(botaoId, dialogoId, aoAbrir) {
    var botao = document.getElementById(botaoId);
    var d = document.getElementById(dialogoId);
    if (!botao || !d || typeof d.showModal !== 'function') return;
    botao.addEventListener('click', function () {
      d.showModal();
      botao.setAttribute('aria-expanded', 'true');
      if (aoAbrir) aoAbrir(d);
    });
    d.addEventListener('close', function () { botao.setAttribute('aria-expanded', 'false'); });
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('[data-fechar]')) d.close();
    });
    // uma ligação dentro do menu fecha-o (para o «voltar» do browser não o encontrar aberto)
    d.addEventListener('click', function (e) { if (e.target.closest('a[href]')) d.close(); });
  }
  ligarDialogo('abrir-menu', 'menu');
  ligarDialogo('abrir-procura', 'procura', function (d) {
    var i = d.querySelector('input[type="search"]');
    if (i) setTimeout(function () { i.focus(); }, 30);
  });
  // o menu é só do telemóvel: ao passar ao computador fecha-se
  var mq = window.matchMedia('(min-width: 981px)');
  mq.addEventListener && mq.addEventListener('change', function (e) { var m = document.getElementById('menu'); if (e.matches && m && m.open) m.close(); });

  // ---------------------------------------------------------------- Instagram
  /* «Vamos conversar?» e as ligações do Instagram: no computador abrem o perfil (o ig.me não abre no
     Instagram Web); num ecrã de toque abrem logo a conversa, na app. */
  if (window.matchMedia('(pointer: coarse)').matches) {
    document.querySelectorAll('a[data-ig]').forEach(function (a) { a.href = 'https://ig.me/m/' + encodeURIComponent(a.getAttribute('data-ig')); });
  }

  // ---------------------------------------------------------------- galeria da ficha
  document.querySelectorAll('[data-galeria]').forEach(function (g) {
    var fila = g.querySelector('.galeria__fila');
    var slides = Array.prototype.slice.call(fila.children);
    var minis = Array.prototype.slice.call(g.querySelectorAll('.galeria__miniaturas a'));
    var pontos = Array.prototype.slice.call(g.querySelectorAll('.galeria__pontos span'));
    var video = g.querySelector('[data-video]');
    function atual() { return Math.round(fila.scrollLeft / Math.max(1, fila.clientWidth)); }
    function marcar() {
      var i = atual();
      pontos.forEach(function (p, k) { p.classList.toggle('ativo', k === i); });
      minis.forEach(function (a) {
        var alvo = document.getElementById(a.getAttribute('href').slice(1));
        if (alvo === slides[i]) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
    var espera = null;
    fila.addEventListener('scroll', function () { clearTimeout(espera); espera = setTimeout(marcar, 60); }, { passive: true });
    minis.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var alvo = document.getElementById(a.getAttribute('href').slice(1));
        if (alvo) fila.scrollTo({ left: alvo.offsetLeft, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      });
    });
    // as setas do teclado mudam de fotografia quando a fila tem o foco
    fila.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var i = Math.max(0, Math.min(slides.length - 1, atual() + (e.key === 'ArrowRight' ? 1 : -1)));
      fila.scrollTo({ left: slides[i].offsetLeft, behavior: 'smooth' });
    });
    // o vídeo (sem som) toca só quando se vê, e pára quando sai; o botão pausa-o (WCAG 2.2.2), e quem pausou
    // decide (não volta a tocar sozinho). Com «menos movimento», fica a imagem e o botão põe-no a tocar.
    if (video) {
      var pausa = video.parentElement.querySelector('[data-pausa]');
      var parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var marcarV = function () { if (!pausa) return; pausa.hidden = false; pausa.classList.toggle('em-pausa', video.paused); pausa.setAttribute('aria-label', video.paused ? 'Pôr o vídeo a tocar' : 'Pausar o vídeo'); };
      video.addEventListener('playing', marcarV); video.addEventListener('pause', marcarV);
      if (pausa) {
        pausa.hidden = false; pausa.classList.add('em-pausa'); pausa.setAttribute('aria-label', 'Pôr o vídeo a tocar');
        pausa.addEventListener('click', function () { if (video.paused) { parado = false; video.preload = 'auto'; var p = video.play(); if (p && p.catch) p.catch(function () {}); } else { parado = true; video.pause(); } });
      }
      if ('IntersectionObserver' in window) {
        var obs = new IntersectionObserver(function (ents) {
          ents.forEach(function (en) {
            if (en.isIntersecting && en.intersectionRatio > 0.6) { if (parado) return; video.preload = 'auto'; var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause();
          });
        }, { threshold: [0, 0.6, 1] });
        obs.observe(video);
      }
    }
  });

  // ---------------------------------------------------------------- pastilhas da loja
  /* As categorias são páginas (/loja/<slug>/): ao mudar, a página abre no mesmo sítio, sem voltar ao topo
     (o Renato, 13 nov 2026). Guarda-se no clique onde a fila estava no ecrã; o script em linha
     da página nova repõe-no antes da primeira pintura. */
  document.querySelectorAll('[data-pastilhas] a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var nav = a.closest('[data-pastilhas]');
      var ul = nav.querySelector('ul');
      try {
        sessionStorage.setItem('terrazo:lugar', JSON.stringify({ para: new URL(a.href).pathname, topo: nav.getBoundingClientRect().top, esq: ul.scrollLeft, t: Date.now() }));
      } catch (er) {}
    });
  });
  // no telemóvel, a pastilha da página aberta fica à vista na fila (menos quando a página veio de uma pastilha)
  var aberta = document.querySelector('[data-pastilhas] a[aria-current]');
  if (aberta && !document.documentElement.hasAttribute('data-lugar')) {
    var ul = aberta.closest('ul');
    if (ul.scrollWidth > ul.clientWidth) ul.scrollLeft = Math.max(0, aberta.offsetLeft - 16);
  }

  // ---------------------------------------------------------------- vídeos que tocam sozinhos
  /* Tocam (sem som, em ciclo) só depois de a página carregar e quando se veem, para não atrasar nada, e
     nunca com «menos movimento» ou «poupar dados»: aí fica a imagem por baixo. Param quando saem do ecrã;
     o botão pausa e retoma, e quem pausou decide (não volta a tocar sozinho). */
  document.querySelectorAll('[data-video-auto]').forEach(function (v) {
    var caixa = v.parentElement;
    var botao = caixa.querySelector('[data-pausa]');
    var poupar = navigator.connection && navigator.connection.saveData;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || poupar) return;
    var parado = false;
    var visivel = !('IntersectionObserver' in window);
    var carregada = document.readyState === 'complete';
    function tocar() { if (parado || !visivel || !carregada) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function marcar() {
      if (!botao) return;
      botao.classList.toggle('em-pausa', v.paused);
      botao.setAttribute('aria-label', v.paused ? 'Pôr o vídeo a tocar' : 'Pausar o vídeo');
    }
    v.addEventListener('playing', function () { caixa.classList.add('a-tocar'); if (botao) botao.hidden = false; marcar(); });
    v.addEventListener('pause', marcar);
    if (botao) botao.addEventListener('click', function () { if (v.paused) { parado = false; tocar(); } else { parado = true; v.pause(); } });
    if ('IntersectionObserver' in window) {
      // arranca com mais de 35 % à vista e só pára quando sai de todo (o Chromium dá isIntersecting = false
      // abaixo do limiar, e o vídeo parava logo depois de alguém carregar em «tocar» com a fotografia a meio)
      new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (en.intersectionRatio >= 0.35) { visivel = true; tocar(); } else if (en.intersectionRatio === 0) { visivel = false; v.pause(); }
        });
      }, { threshold: [0, 0.35] }).observe(caixa);
    }
    if (!carregada) window.addEventListener('load', function () { carregada = true; tocar(); });
  });

  // ---------------------------------------------------------------- entradas ao descer
  /* Como no apple.com: o que está ABAIXO do primeiro ecrã entra a subir ligeiramente, ao aparecer. O
     primeiro ecrã nunca pisca (o título é o maior elemento pintado), e sem JavaScript ou com «menos
     movimento» está tudo à vista. Uma fila que desliza de lado entra inteira. */
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var ALVOS = '.seccao__topo, .montra__item, .destaque__cartao, .nomes__texto, .fila, .aromas__foto, .aromas__texto, .sara__fotos, .sara__texto, .grelha > li, .colecoes > li, .mosaico li, .contacto, .leitura__foto, .rodape__grelha > *';
    var obs = new IntersectionObserver(function (ents) {
      var k = 0;
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.style.setProperty('--d', (Math.min(k++, 6) * 0.08).toFixed(2) + 's');
        el.classList.add('entrou');
        el.addEventListener('animationend', function fim() { el.classList.remove('revelar', 'entrou'); el.style.removeProperty('--d'); el.removeEventListener('animationend', fim); });
        obs.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll(ALVOS).forEach(function (el) {
      if (el.parentElement && el.parentElement.closest(ALVOS)) return;
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight || r.width === 0) return;
      var fila = el.closest('.fila, .destaque__pecas, .grelha');
      if (fila && fila !== el && fila.scrollWidth > fila.clientWidth) return;
      el.classList.add('revelar');
      obs.observe(el);
    });
    // salvaguarda: aos 4 s, nada fica escondido (um observador que não disparou)
    setTimeout(function () { document.querySelectorAll('.revelar:not(.entrou)').forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < window.innerHeight) el.classList.remove('revelar'); }); }, 4000);
  }
})();

/* ——— assinatura-r-digital 1.3.1: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari via-se a cor da página, e a faixa parecia cortada. O Safari pinta essa zona com a cor do que estiver fixo no
   fundo do ecrã, mas não a lê enquanto a página ressalta no fim: por isso a cor entra mal o rodapé lá chega, numa tira de 12 px, e já está certa quando
   a faixa aparece. Por baixo da faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Noutros programas do iPhone, sem essa zona, a tira só
   entra quando a faixa a tapa. O fundo da página não se muda, porque o Safari usa-o também na faixa da hora. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, faixa = document.querySelector('.assinatura-rd'), rodape, cedo, tira, cauda, fechada = false, posta = false, pressa = 0, toques, dedo, onde = 0, quando = 0, impulso = 0, largou = 0, calma;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(rodape, 'assinatura-rd-rodape'); diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return;
  cedo = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
  // a cor da faixa tal como se vê: o véu dela por cima do que tiver atrás
  function cor() {
    var soma = [0, 0, 0], falta = 1, e, c, n, k, i;
    for (e = faixa; falta > .001; e = e && e.parentElement) {
      c = e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)';
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // entra na página e sai dela (display), e não só da vista: o Safari só torna a ler quando uma peça fixa entra ou sai
  function por(c) { tira.style.backgroundColor = c; tira.style.display = c ? 'block' : 'none'; }
  function ver() {
    // a faixa tem de fechar a página, de lado a lado. No Safari a tira entra já com 48 px de rodapé: com menos, via-se por baixo dos cantos redondos
    var f = faixa.getBoundingClientRect(), chao = rodape.getBoundingClientRect().top, c,
      fecha = f.bottom + scrollY >= html.scrollHeight - 1 && f.width >= html.clientWidth - 1,
      quer = fecha && (posta && pressa > 0 || (cedo ? chao - pressa * 120 : f.top) <= innerHeight - (cedo ? 48 : 12) + .5); // depois de entrar, fica enquanto a página descer: há notícias mal medidas, e a cor piscava
    if (fecha === fechada && quer === posta) return;
    c = fecha ? cor() : '';
    cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    if (quer !== posta) {
      html.classList.toggle('assinatura-rd-rodape', quer || chao < innerHeight); // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      por(quer ? c : '');
    }
    fechada = fecha; posta = quer;
  }
  function peca(nome) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); return faixa.appendChild(e); }
  tira = peca('tira'); cauda = peca('cauda'); por(''); cauda.style.display = 'none';
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Enquanto encolhe a barra dele, o Safari só diz por onde vai a página de 100 em 100 ms. Num rodapé curto, com um impulso forte, a primeira notícia já
  // vinha do ressalto, tarde demais para ele ler. Por isso conta-se com a pressa do dedo, em px por ms: se o rodapé lá chega antes da notícia seguinte,
  // a cor entra já. Se afinal a página parar antes, sai. Logo depois de levantar o dedo vale a pressa dele: as primeiras notícias ainda vêm atrasadas
  function corre(v) { pressa = Math.max(0, Math.min(v, 12)); ver(); clearTimeout(calma); calma = setTimeout(function () { pressa = 0; if (!toques) dedo = false; ver(); }, 200); }
  addEventListener('scroll', function () {
    var t = performance.now(), v = (scrollY - onde) / Math.max(16, Math.min(t - quando, 100));
    onde = scrollY; quando = t;
    if (dedo && v) corre(t - largou < 200 ? Math.max(v, impulso) : v); else ver();
  }, { passive: true });
  if (cedo) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var a;
      if (i < 1) { toques = []; dedo = true; impulso = 0; }
      if (i < 2) { toques = (toques || []).concat([[e.timeStamp, e.touches[0].screenY]]).slice(-4); return; }
      a = toques; toques = null; largou = performance.now();
      if (i < 3 && a && a[1]) impulso = (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]);
      dedo = impulso > .3; // um toque num link não é impulso: o salto que se segue é da própria página
      if (dedo) corre(impulso);
    }, { passive: true });
  });
  // acabou de sair o que estava fixo por cima (a barra de compra, o aviso dos cookies): a tira torna a entrar, para o Safari a ler
  addEventListener('transitionend', function (e) {
    if (posta && e.target.nodeType === 1 && getComputedStyle(e.target).position === 'fixed') { por(''); tira.getBoundingClientRect(); por(cor()); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
