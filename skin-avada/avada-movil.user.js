// ==UserScript==
// @name         Avada Nocturno (celu)
// @namespace    hana-park
// @version      1.1.0
// @description  Skin personal para la version movil de Harry Potter Avada Kedavra
// @author       Hana Park
// @match        https://hp-avada-kedavra.foroactivo.com/*
// @run-at       document-start
// @noframes
// ==/UserScript==
(function () {
  'use strict';
  // El diseno vive en GitHub: se guarda una copia en el telefono y se renueva sola.
  var URL_CSS = 'https://raw.githubusercontent.com/jesleytherabbit-prog/codes/skin-v3/skin-avada/avada-movil.css', CLAVE = 'avada-nocturno-css';
  var raiz = document.documentElement, st = document.createElement('style');
  function leer() { try { return localStorage.getItem(CLAVE) || ''; } catch (e) { return ''; } }
  function oscuro() { raiz.classList.add('fa_darkmode'); if (document.body) document.body.classList.add('fa_darkmode'); }
  st.textContent = leer();
  raiz.appendChild(st);
  oscuro();
  fetch(URL_CSS, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (t) {
    if (t.indexOf('mpage-body-modern') < 0 || t === st.textContent) return;
    st.textContent = t;
    try { localStorage.setItem(CLAVE, t); } catch (e) {}
    setTimeout(ajustar, 300);
  }).catch(function () {});
  // Los codigos de rol suelen medir 500 px o mas: se achican para que entren enteros.
  function ajustar() {
    document.querySelectorAll('.post-content').forEach(function (p) {
      p.style.zoom = '';
      var cs = getComputedStyle(p), libre = p.clientWidth, real = p.scrollWidth;
      if (libre > 0 && real > libre + 4) {
        [].forEach.call(p.children, function (h) {
          if (/^(BR|SCRIPT|STYLE|INS|IFRAME)$/.test(h.tagName) || h.matches('.google-auto-placed,.google-anno,.google-anno-skip,[id^=taboola]')) return;
          h.style.zoom = '';
          var a = libre - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), w = Math.max(h.scrollWidth, h.offsetWidth);
          if (w > a * 1.06) h.style.zoom = Math.max(0.4, a / w);
        });
      }
    });
  }
  // Tema elegido: se recuerda en este telefono.
  var TEMA = 'avada-tema', tema = 'chino';
  try { tema = localStorage.getItem(TEMA) || tema; } catch (e) {}
  raiz.dataset.tema = tema;
  // Botones para cambiar de tema. Cada uno: [valor, texto, dibujo]
  var OPC = [
    ['chino', 'Año Nuevo Chino', '<path d="M12 2v2.500M8.500 4.500h7M8.500 17.500h7M8.500 4.500C3.500 7 3.500 15 8.500 17.500M15.500 4.500c5 2.500 5 10.500 0 13M12 4.500v13M12 17.500V22M10.500 22v-2M13.500 22v-2"/>'],
    ['noche', 'Nocturno', '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>']
  ];
  function botonera(actual, alElegir) {
    var c = document.createElement('div'), s = document.createElement('style');
    c.id = 'avada-temas';
    s.textContent = '#avada-temas{position:fixed;z-index:9998;left:14px;bottom:78px;display:flex;gap:2px;padding:4px;border-radius:999px;background:rgba(20,16,26,.86);box-shadow:0 0 0 1px rgba(227,184,104,.4),0 6px 18px rgba(0,0,0,.35)}' +
      '#avada-temas button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:7px;height:34px;padding:0 8px;border-radius:999px;cursor:pointer;color:#cdbfae;font:600 13px/1 Nunito,Verdana,sans-serif}' +
      '#avada-temas svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}' +
      '#avada-temas span{display:none!important}#avada-temas button:hover{color:#fff}#avada-temas button:focus-visible{box-shadow:0 0 0 2px #e3b868}' +
      '#avada-temas button[aria-pressed=true]{background:#e3b868;color:#1a0c12}' +
      '#mpage-body-modern #avada-temas{bottom:138px}' +
      '@media print{#avada-temas{display:none}}';
    function pinta(v) { [].forEach.call(c.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.value === v); }); }
    OPC.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.value = o[0]; b.title = 'Tema: ' + o[1];
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + o[2] + '</svg><span>' + o[1] + '</span>';
      b.addEventListener('click', function () { alElegir(o[0]); pinta(o[0]); });
      c.appendChild(b);
    });
    c.appendChild(s); document.body.appendChild(c); pinta(actual);
  }
  function elegir(v) { raiz.dataset.tema = v; try { localStorage.setItem(TEMA, v); } catch (e) {} }
  function listo() {
    oscuro(); document.head.appendChild(st); ajustar();
    if (document.getElementById('mpage-body-modern') && !document.getElementById('avada-temas')) botonera(raiz.dataset.tema, elegir);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
  window.addEventListener('load', ajustar);
})();
