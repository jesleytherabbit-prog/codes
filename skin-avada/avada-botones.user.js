// ==UserScript==
// @name         Avada Nocturno: botones de tema
// @namespace    hana-park
// @version      1.0.0
// @description  Agrega dos botones para pasar del tema de Año Nuevo Chino al Nocturno
// @author       Hana Park
// @match        https://hp-avada-kedavra.foroactivo.com/*
// @match        https://*.cbox.ws/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @downloadURL  https://raw.githubusercontent.com/jesleytherabbit-prog/codes/skin-v3/skin-avada/avada-botones.user.js
// @updateURL    https://raw.githubusercontent.com/jesleytherabbit-prog/codes/skin-v3/skin-avada/avada-botones.user.js
// ==/UserScript==
(function () {
  'use strict';
  var raiz = document.documentElement;
  function poner(v) { if (v) raiz.style.setProperty('--tema', v); }
  poner(GM_getValue('tema', ''));
  // si cambias el tema en una pestaña, cambia en todas (y en el Pensadero)
  GM_addValueChangeListener('tema', function (n, antes, v) { poner(v); });
  if (window.top !== window.self || !/foroactivo/.test(location.hostname)) return;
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
  function listo() {
    if (document.body.id !== 'phpbb') return;
    // espera un toque a que Stylus ponga su valor, para marcar el boton correcto
    setTimeout(function () {
      var v = GM_getValue('tema', '') || getComputedStyle(raiz).getPropertyValue('--tema').trim() || 'noche';
      botonera(v, function (n) { GM_setValue('tema', n); poner(n); });
    }, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
})();
