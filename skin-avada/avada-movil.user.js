// ==UserScript==
// @name         Avada Nocturno (celu)
// @namespace    hana-park
// @version      1.3.0
// @description  Skin personal para la version movil de Harry Potter Avada Kedavra
// @author       Hana Park
// @match        https://hp-avada-kedavra.foroactivo.com/*
// @run-at       document-start
// @noframes
// @downloadURL  https://raw.githubusercontent.com/jesleytherabbit-prog/codes/skin-v3/skin-avada/avada-movil.user.js
// @updateURL    https://raw.githubusercontent.com/jesleytherabbit-prog/codes/skin-v3/skin-avada/avada-movil.user.js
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
    ['noche', 'Nocturno', '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>'],
    ['clasico', 'Avada clásico', '<path d="M5.500 21V10.500L12 3l6.500 7.500V21M9 21v-7.500a3 3 0 0 1 6 0V21M3.500 21h17"/>']
  ];
  function botonera(actual, alElegir) {
    var c = document.createElement('div'), s = document.createElement('style'), lista = document.createElement('div'), abre = document.createElement('button');
    c.id = 'avada-temas'; lista.id = 'avada-temas-lista'; lista.hidden = true;
    s.textContent = '#avada-temas{position:fixed;z-index:9998;left:14px;bottom:78px;font:600 14px/1 Nunito,Verdana,sans-serif}' +
      '#avada-temas button{all:unset;box-sizing:border-box;display:flex;align-items:center;cursor:pointer;color:#d9ccba;-webkit-tap-highlight-color:transparent}' +
      '#avada-temas svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}' +
      '#avada-temas>button{justify-content:center;width:42px;height:42px;border-radius:50%;background:rgba(20,16,26,.88);box-shadow:0 0 0 1px rgba(227,184,104,.45),0 4px 14px rgba(0,0,0,.35);color:#e3b868}' +
      '#avada-temas-lista{position:absolute;left:0;bottom:50px;padding:5px;border-radius:12px;background:#17131c;box-shadow:0 0 0 1px rgba(227,184,104,.4),0 10px 26px rgba(0,0,0,.5)}' +
      '#avada-temas-lista[hidden]{display:none}' +
      '#avada-temas-lista button{gap:10px;width:100%;height:42px;padding:0 16px 0 11px;border-radius:8px;white-space:nowrap}' +
      '#avada-temas-lista button:hover{background:rgba(255,255,255,.07);color:#fff}#avada-temas button:focus-visible{box-shadow:0 0 0 2px #e3b868}' +
      '#avada-temas-lista button[aria-pressed=true]{background:#e3b868;color:#1a0c12}' +
      '#mpage-body-modern #avada-temas{bottom:138px}' +
      '@media print{#avada-temas{display:none}}';
    function dibujo(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
    function pinta(v) {
      [].forEach.call(lista.children, function (b) { b.setAttribute('aria-pressed', b.value === v); });
      var o = OPC.filter(function (x) { return x[0] === v; })[0] || OPC[0];
      abre.innerHTML = dibujo(o[2]); abre.title = 'Tema: ' + o[1]; abre.setAttribute('aria-label', 'Cambiar tema. Ahora: ' + o[1]);
    }
    function mostrar(si) { lista.hidden = !si; abre.setAttribute('aria-expanded', si); }
    OPC.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.value = o[0]; b.innerHTML = dibujo(o[2]) + '<span>' + o[1] + '</span>';
      b.addEventListener('click', function () { alElegir(o[0]); pinta(o[0]); mostrar(false); abre.focus(); });
      lista.appendChild(b);
    });
    abre.type = 'button'; abre.setAttribute('aria-controls', lista.id);
    abre.addEventListener('click', function () { mostrar(lista.hidden); });
    document.addEventListener('click', function (e) { if (!c.contains(e.target)) mostrar(false); });
    c.addEventListener('keydown', function (e) { if (e.key === 'Escape') { mostrar(false); abre.focus(); } });
    c.appendChild(s); c.appendChild(lista); c.appendChild(abre); document.body.appendChild(c); pinta(actual); mostrar(false);
  }
  // Probador: muestra el mensaje que estas escribiendo como lo ve el resto, en el Avada clasico.
  // Usa la misma vista previa del foro: no publica ni guarda nada.
  function probador(pagina) {
    var campo = document.querySelector('form textarea[name=message]');
    if (!campo || document.getElementById('avada-probar')) return;
    var form = campo.form, INI = 'avadaini7q', FIN = 'avadafin7q';
    var boton = document.createElement('button');
    boton.type = 'button'; boton.id = 'avada-probar'; boton.textContent = 'Ver en Avada clásico';
    boton.style.cssText = 'display:inline-block;margin:6px;padding:8px 16px;border:1px solid #a5834f;border-radius:999px;background:#0d0d0d;color:#d8c39a;font:600 14px/1.2 Nunito,Verdana,sans-serif;cursor:pointer';
    var previa = form.querySelector('[name=preview]');
    if (previa) previa.insertAdjacentElement('afterend', boton);
    else (form.querySelector('.sceditor-container') || campo).insertAdjacentElement('afterend', boton);
  
    function texto() {
      var ed = form.querySelector('.sceditor-container textarea');
      if (ed && ed.offsetParent) return ed.value;
      try { var i = pagina.jQuery(campo).sceditor('instance'); if (i && i.val) return i.val(); } catch (e) {}
      return campo.value;
    }
    function buscar(doc, marca) {
      var w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) if (n.data.indexOf(marca) >= 0 && !n.parentElement.closest('textarea,script,style,title')) return n;
    }
    function pedir(msj) {
      var ruta = new URL(form.getAttribute('action') || location.href, location.href);
      if (ruta.origin !== location.origin || !/^\/(post|privmsg)/.test(ruta.pathname)) return Promise.reject(new Error('formulario'));
      var d = new URLSearchParams();
      new FormData(form).forEach(function (v, k) { if (typeof v === 'string' && !/^(post|save|draft|submit|message|preview)$/.test(k)) d.append(k, v); });
      d.set('message', INI + msj + FIN);
      d.set('preview', (previa && previa.value) || 'Previsualizar');
      return fetch(ruta.href, { method: 'POST', body: d, credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (h) {
        var doc = new DOMParser().parseFromString(h, 'text/html'), a = buscar(doc, INI), b = buscar(doc, FIN);
        if (!a) throw new Error('previa');
        var caja = document.createElement('div');
        if (b) {
          var r = doc.createRange();
          r.setStart(a, a.data.indexOf(INI) + INI.length); r.setEnd(b, b.data.indexOf(FIN));
          caja.appendChild(document.importNode(r.cloneContents(), true));
        } else {
          a.data = a.data.replace(INI, '');
          caja.innerHTML = (a.parentElement.closest('.content,.postbody,.post-content') || a.parentElement).innerHTML;
        }
        caja.querySelectorAll('script').forEach(function (s) { s.remove(); });
        return caja;
      });
    }
  
    // --- colores ---
    function rgb(c) { var m = (c.match(/[\d.]+/g) || []).map(Number); return m.length > 2 ? m : [0, 0, 0, 0]; }
    function lum(c) { var v = c.slice(0, 3).map(function (x) { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
    function contraste(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
    function hex(c) { return '#' + c.slice(0, 3).map(function (x) { return ('0' + Math.round(x).toString(16)).slice(-2); }).join(''); }
    function fondo(e, tope) {
      for (; e && e !== tope; e = e.parentElement) {
        if (e.classList.contains('clearfix') && e.classList.contains('content')) return [17, 16, 14];
        var s = getComputedStyle(e), c = rgb(s.backgroundColor);
        if (s.backgroundImage !== 'none') return null;
        if (c.length === 3 || c[3] > 0.5) return c;
      }
      return [17, 16, 14];
    }
    function aclarar(c, f) {
      var meta = lum(f) > 0.18 ? [0, 0, 0] : [255, 255, 255];
      for (var t = 0; t <= 1; t += 0.04) {
        var n = c.slice(0, 3).map(function (x, i) { return x + (meta[i] - x) * t; });
        if (contraste(n, f) >= 4.5) return hex(n);
      }
    }
    function revisar(cont) {
      var base = getComputedStyle(cont).color, vistos = {}, lista = [];
      cont.querySelectorAll('*').forEach(function (e) {
        if (/^(STYLE|SCRIPT|BR|IMG)$/.test(e.tagName)) return;
        var t = [].filter.call(e.childNodes, function (n) { return n.nodeType === 3 && /[\wáéíóúñ]/i.test(n.data); }).map(function (n) { return n.data.trim(); }).join(' ');
        if (!t) return;
        var c = getComputedStyle(e).color, f = fondo(e, cont.parentElement);
        if (c === base && f && hex(f) === '#11100e') return;
        var k = c + (f ? hex(f) : 'img');
        if (vistos[k]) return; vistos[k] = 1;
        lista.push({ c: rgb(c), f: f, t: t.slice(0, 60), r: f ? contraste(rgb(c), f) : 0 });
      });
      return lista.sort(function (a, b) { return a.r - b.r; });
    }
  
    // --- ventana ---
    function abrir(caja) {
      var capa = document.createElement('div'), s = capa.attachShadow({ mode: 'open' });
      capa.id = 'avada-clasico';
      capa.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483000';
      s.innerHTML = '<link rel="stylesheet" href="/0-ltr.css"><style>' +
        '.av-velo{position:absolute;inset:0;background:rgba(0,0,0,.72);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 12px;box-sizing:border-box}' +
        '.av-hoja{width:min(680px,100%);background:#0d0d0d;border:1px solid #3a3229;border-radius:8px;overflow:hidden;flex:none}' +
        '.av-barra{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:#151413;border-bottom:1px solid #2a2622;font:600 15px/1.3 Nunito,Verdana,sans-serif;color:#d8d5c9}' +
        '.av-barra button{all:unset;cursor:pointer;padding:6px 14px;border-radius:999px;background:#a5834f;color:#0d0d0d;font:700 14px/1.2 Nunito,Verdana,sans-serif}.av-barra button:focus-visible{outline:2px solid #fff}' +
        '.av-pag{overflow-x:auto;overflow-y:hidden;padding:14px;background:#0d0d0d}' +
        '#phpbb,#wrap,.post,.inner{all:unset;display:block!important;background:#0d0d0d!important}' +
        '#phpbb{font-size:10px!important}#phpbb .postbody{float:none!important;width:618px!important;margin:0 auto!important;padding:0!important;color:#797969}' +
        '#phpbb .content{min-height:0;font-family:Verdana,sans-serif;color:#797969;max-height:none!important}' +
        '.av-col{padding:14px 16px 16px;background:#151413;border-top:1px solid #2a2622;font:14px/1.45 Nunito,Verdana,sans-serif;color:#b3b09e}' +
        '.av-col p{margin:0 0 10px;color:#d8d5c9;font-weight:600}.av-col div{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:7px 0;border-top:1px solid #24211e}' +
        '.av-col i{font-style:normal;padding:3px 9px;border-radius:4px;max-width:100%;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.av-col b{font-weight:600;color:#d8d5c9}' +
        '</style><div class="av-velo"><div class="av-hoja" role="dialog" aria-modal="true" aria-label="Tu post en Avada clásico"><div class="av-barra"><span>Tu post en Avada clásico</span><button type="button">Cerrar</button></div>' +
        '<div class="av-pag"><div id="phpbb"><div id="wrap"><div class="post row2"><div class="inner"><div class="postbody"><div class="content clearfix"></div></div></div></div></div></div></div><div class="av-col"></div></div></div>';
      var cont = s.querySelector('.content'), pag = s.querySelector('.av-pag'), col = s.querySelector('.av-col');
      while (caja.firstChild) cont.appendChild(caja.firstChild);
      function cerrar() { capa.remove(); document.removeEventListener('keydown', tecla); boton.focus(); }
      function tecla(e) { if (e.key === 'Escape') cerrar(); }
      s.querySelector('button').addEventListener('click', cerrar);
      s.querySelector('.av-velo').addEventListener('click', function (e) { if (e.target === this) cerrar(); });
      document.addEventListener('keydown', tecla);
      document.body.appendChild(capa); s.querySelector('button').focus();
      var hecho = false;
      function informe() {
        if (hecho) return; hecho = true;
        var libre = pag.clientWidth - 28; if (libre < 618) s.querySelector('#phpbb').style.zoom = libre / 618;
        var L = revisar(cont), p = document.createElement('p'); col.textContent = '';
        var mal = L.filter(function (x) { return x.f && x.r < 3; }).length;
        p.textContent = !L.length ? 'No usaste colores propios: todo va con el gris del foro.' : mal ? (mal === 1 ? 'Hay 1 color que cuesta leer en el clásico:' : 'Hay ' + mal + ' colores que cuesta leer en el clásico:') : 'Tus colores se leen en el clásico:';
        col.appendChild(p);
        L.forEach(function (x) {
          var d = document.createElement('div'), i = document.createElement('i'), b = document.createElement('b');
          i.textContent = x.t; i.style.color = hex(x.c); i.style.background = x.f ? hex(x.f) : '#0d0d0d';
          var est = !x.f ? 'sobre una imagen, miralo a ojo' : x.r >= 4.4 ? 'se lee bien' : x.r >= 3 ? 'se lee justo' : 'cuesta leerlo';
          var sug = x.f && x.r < 4.4 && aclarar(x.c, x.f);
          b.textContent = hex(x.c) + ': ' + est + (sug ? '. Probá ' + sug : '');
          if (sug) { var m = document.createElement('span'); m.textContent = '■'; m.style.cssText = 'font-size:22px;line-height:0;vertical-align:-2px;color:' + sug; b.appendChild(document.createTextNode(' ')); b.appendChild(m); }
          d.appendChild(i); d.appendChild(b); col.appendChild(d);
        });
      }
      var hoja = s.querySelector('link'); hoja.onload = informe; hoja.onerror = informe; setTimeout(informe, 2500);
    }
    boton.addEventListener('click', function () {
      var t = texto();
      if (!t.trim()) { avisar('Escribí algo primero'); return; }
      boton.disabled = true; boton.textContent = 'Armando la vista…';
      pedir(t).then(function (c) { abrir(c); listo(); }, function () { avisar('No pude armar la vista'); });
    });
    function listo() { boton.disabled = false; boton.textContent = 'Ver en Avada clásico'; }
    function avisar(m) { boton.disabled = true; boton.textContent = m; setTimeout(listo, 2200); }
  }
  function elegir(v) { raiz.dataset.tema = v; try { localStorage.setItem(TEMA, v); } catch (e) {} }
  function listo() {
    oscuro(); document.head.appendChild(st); ajustar();
    if (document.getElementById('mpage-body-modern') && !document.getElementById('avada-temas')) botonera(raiz.dataset.tema, elegir);
    probador(window);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
  window.addEventListener('load', ajustar);
})();
