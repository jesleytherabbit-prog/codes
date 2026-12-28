// ==UserScript==
// @name         Avada Nocturno (celu)
// @namespace    hana-park
// @version      1.0.0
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
  function listo() { oscuro(); document.head.appendChild(st); ajustar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
  window.addEventListener('load', ajustar);
})();
