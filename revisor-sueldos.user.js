// ==UserScript==
// @name         Revisor de sueldos - HP Avada Kedavra
// @namespace    hp-avada-kedavra
// @version      1.1.1
// @description  Comprueba las solicitudes de los temas "Sueldos de..." contra las normas y los directorios del foro. Solo lee: no publica ni modifica nada.
// @match        https://hp-avada-kedavra.foroactivo.com/t*
// @downloadURL  https://raw.githubusercontent.com/jesleytherabbit-prog/codes/main/revisor-sueldos.user.js
// @updateURL    https://raw.githubusercontent.com/jesleytherabbit-prog/codes/main/revisor-sueldos.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function AVADA_SUELDOS() {
  'use strict';

  /* ---------- AJUSTES: lo que puede cambiar si cambian las normas ---------- */
  const CFG = {
    temaEmpleos: 29369,      // Directorio de Empleos Roleros
    temaCargos: 17176,       // Directorio de Cargos
    foroSueldos: '/f172',    // Subforo de sueldos
    pausaMs: 650,            // Pausa entre páginas (si es menor, el foro bloquea)
    diaTopeClase: 15,        // Las clases abren y cierran con tope el día 15
    diasAntesClase: 7,       // Muchas clases se abren los últimos días del mes anterior
    maxTurnosClase: 5,
    maxArticulos: 4,
    // Grageas por categoría: novato, competente, experto, maestro, legendario
    tabla: {
      'Muy bajo': [15, 25, 40, 60, 100],
      'Bajo': [30, 50, 80, 120, 200],
      'Medio': [45, 75, 125, 175, 300],
      'Alto': [60, 100, 160, 250, 400],
      'Muy alto': [75, 125, 200, 300, 500]
    },
    // Plus del profesor por turno: [máximo de alumnos, grageas]
    plusUnaClase: [[7, 5], [10, 10], [13, 15], [16, 20], [19, 25]],
    plusDosClases: [[4, 15], [7, 20], [10, 25], [13, 30], [16, 35], [19, 40]],
    cuentasSistema: ['Tramas', 'Dados Mágicos', 'Staff', 'Admin AvadaKedavra'],
    // Cargos que la gente escribe con otro nombre
    aliasCargos: [[/recepcionista/i, 'Bovedero'], [/banquer|sueldos/i, 'Banquero'], [/sab[ií]as/i, 'Diseñador widget']],
    siglas: { eyt: 'encantamientos transformaciones', dcao: 'defensa artes oscuras', hm: 'historia magia', ccm: 'cuidado criaturas', eemm: 'estudios muggles', mr: 'magia ritual', aaa: 'adivinacion astronomia', hyp: 'herbologia pociones' }
  };

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const ABR = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11 };
  const NIVELES = ['Novato', 'Competente', 'Experto', 'Maestro', 'Legendario'];

  /* ---------- Utilidades de texto ---------- */
  const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const limpio = s => (s || '').replace(/⟦\d+⟧/g, '').replace(/\s+/g, ' ').trim();
  const corto = (s, n) => s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
  const fechaTxt = d => d ? d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() : '?';
  const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];

  function casiIgual(a, b) { // tolera una letra de diferencia (Mills / Mils)
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
  }
  function mismoPJ(a, b) { // "Lyall L. Clark" = "Lyall Lovelace-Clark" = "Lyall Clark"
    const x = norm(a).split(' '), y = norm(b).split(' ');
    if (!x[0] || !casiIgual(x[0], y[0])) return false;
    const rx = x.slice(1), ry = y.slice(1);
    if (!rx.length || !ry.length) return true;
    return rx.some(p => ry.some(q => p.length > 1 && q.length > 1 ? casiIgual(p, q) : p[0] === q[0]));
  }
  function leerNivel(t) {
    const n = norm(t);
    return ['novat', 'compet', 'expert', 'maestr', 'legend'].findIndex(r => new RegExp('\\b' + r).test(n));
  }
  function leerCategoria(t) {
    const m = norm(t).match(/\b(muy )?(baj|medi|alt)[oa]\b/);
    if (!m) return null;
    if (m[2] === 'medi') return 'Medio';
    return m[1] ? (m[2] === 'baj' ? 'Muy bajo' : 'Muy alto') : (m[2] === 'baj' ? 'Bajo' : 'Alto');
  }
  function leerGrageas(t) {
    t = limpio(t);
    const igual = t.lastIndexOf('=');
    let m = igual >= 0 && t.slice(igual).match(/\d+/);
    m = m || t.match(/(\d+)\s*(?:grageas|grajeas|g\b)/i) || t.match(/\d+/);
    return m ? +(m[1] || m[0]) : null;
  }
  function leerFecha(t) {
    const h = (t.match(/(\d{1,2}):(\d{2})/) || [0, 0, 0]);
    const m = t.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/);
    if (m && norm(m[2]) in ABR) return new Date(+m[3], ABR[norm(m[2])], +m[1], +h[1], +h[2]);
    if (/\b(hoy|ayer)\b/i.test(t)) {
      const d = new Date();
      if (/ayer/i.test(t)) d.setDate(d.getDate() - 1);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), +h[1], +h[2]);
    }
    return null;
  }
  function texto(el, enlaces) { // texto con saltos de línea; cada enlace deja una marca ⟦n⟧
    let s = '';
    (function pasa(n) {
      n.childNodes.forEach(c => {
        if (c.nodeType === 3) { s += c.nodeValue; return; }
        if (c.nodeType !== 1) return;
        const g = c.tagName;
        if (g === 'STYLE' || g === 'SCRIPT') return;
        if (g === 'BR') { s += '\n'; return; }
        if (enlaces && (g === 'BLOCKQUOTE' || (g === 'DL' && !c.classList.contains('spoiler')))) return; // citas
        if (g === 'A' && enlaces && c.getAttribute('href')) { enlaces.push(c.getAttribute('href')); s += '⟦' + (enlaces.length - 1) + '⟧'; }
        pasa(c);
        if (/^(DIV|P|LI|TR|DT|DD|CENTER|H\d)$/.test(g)) s += '\n';
      });
    })(el);
    return s.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ');
  }
  const idTema = h => { const m = (h || '').match(/\/t(\d+)/); return m ? +m[1] : null; };

  /* ---------- Lectura del foro (de una en una y con pausas) ---------- */
  const paginas = new Map();
  let cola = Promise.resolve(), leidas = 0, alLeer = () => {}, cancelado = false;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  function pagina(ruta) {
    if (paginas.has(ruta)) return paginas.get(ruta);
    const p = cola.then(async () => {
      for (let i = 0; i < 6; i++) {
        if (cancelado) throw new Error('cancelado');
        await espera(CFG.pausaMs);
        const r = await fetch(ruta, { credentials: 'same-origin' });
        if (r.status === 429 || r.status >= 500) { alLeer('El foro pide esperar un momento…'); await espera(5000 * (i + 1)); continue; }
        if (!r.ok) return null;
        leidas++; alLeer();
        return new DOMParser().parseFromString(await r.text(), 'text/html');
      }
      throw new Error('El foro no respondió. Vuelve a intentarlo en unos minutos.');
    });
    cola = p.catch(() => {});
    paginas.set(ruta, p);
    p.catch(() => paginas.delete(ruta));
    return p;
  }
  function mensajes(doc) {
    return [...doc.querySelectorAll('.post')].map(p => {
      const a = p.querySelector('.author');
      const c = p.querySelector('.content');
      if (!a || !c) return null;
      const autor = (a.querySelector('strong') || a.querySelector('a') || a).textContent.trim();
      return { id: (p.id || '').replace(/\D/g, ''), autor, fecha: leerFecha(a.textContent.replace(autor, ' ')), cont: c };
    }).filter(Boolean);
  }
  const temas = new Map();
  function tema(id) {
    if (!temas.has(id)) temas.set(id, (async () => {
      const d = await pagina('/t' + id + '-x');
      const m0 = d ? mensajes(d) : [];
      if (!m0.length) return null;
      let max = 0;
      d.querySelectorAll('a[href*="/t' + id + 'p"]').forEach(a => {
        const k = a.getAttribute('href').match(new RegExp('/t' + id + 'p(\\d+)')); if (k) max = Math.max(max, +k[1]);
      });
      const fin = max ? mensajes(await pagina('/t' + id + 'p' + max + '-x') || d) : m0;
      const t = {
        id, titulo: ((d.querySelector('h1') || {}).textContent || d.title).trim(), inicio: m0[0], ultimo: fin[fin.length - 1], fin, m0,
        cerrado: [...d.querySelectorAll('.topic-actions img')].some(i => /cerrado/i.test(i.alt + i.title)),
        clase: !!d.querySelector('.topic-actions a[href*="aulas-y-clases"], .topic-actions a[href*="clases-de-hogwarts"]'),
        todos: async () => {
          if (!max) return m0;
          const r = [...m0];
          for (let p = 15; p <= max; p += 15) { const x = await pagina('/t' + id + 'p' + p + '-x'); if (x) r.push(...mensajes(x)); }
          return r;
        }
      };
      return t;
    })());
    const p = temas.get(id);
    p.catch(() => temas.delete(id));
    return p;
  }

  /* ---------- Directorios oficiales ---------- */
  async function leerEmpleos() {
    const t = await tema(CFG.temaEmpleos); if (!t) return [];
    const out = []; let puesto = null;
    (await t.todos()).forEach(m => texto(m.cont).split('\n').forEach(l => {
      l = l.trim();
      const h = l.match(/#\s*([^#\[\]]{3,100}?)\s*:?\s*(?:\[[^\]]*\]\s*)*\[Sueldo ([^\]]+)\]/i);
      if (h) { puesto = { nombre: h[1].replace(/:$/, '').trim(), cat: leerCategoria(h[2]) }; if (!/^\W*Empleado/i.test(l)) return; }
      if (!puesto || !/^(•|-|Empleado)/i.test(l)) return;
      const s = l.replace(/^Empleado(\/s|s)?\s*:/i, '').replace(/^[\s•-]+/, '').replace(/\*[^*]*\*/g, '');
      const par = s.indexOf('('), niv = leerNivel((s.match(/\([^)]*\)/g) || []).slice(0, 2).join(' '));
      if (par < 2 || niv < 0) return;
      const antes = s.slice(0, par).split(':');
      const f = s.match(/\[(\d{1,2})\/(\d{1,2})\/(\d{2,4})\]/);
      const anio = f && (f[3].length === 2 ? 2000 + +f[3] : +f[3]);
      out.push({ pj: antes.pop().trim(), puesto: puesto.nombre, detalle: antes.join(' ') + ' ' + s.slice(par, s.indexOf('[') > 0 ? s.indexOf('[') : undefined), cat: puesto.cat, nivel: niv, desde: f && anio < 2100 ? new Date(anio, f[2] - 1, +f[1]) : null });
    }));
    return out;
  }
  async function leerCargos() {
    const t = await tema(CFG.temaCargos); if (!t) return [];
    const out = [];
    (await t.todos()).forEach(m => texto(m.cont).split('\n').forEach(l => {
      const k = l.replace(/^\W+/, '').match(/^(Cargo|Sueldo|Encargad[oa]s?)\s*:\s*(.*)$/i); if (!k) return;
      if (/^cargo/i.test(k[1])) out.push({ nombre: k[2].trim(), sueldo: '', enc: [] });
      else if (out.length && /^sueldo/i.test(k[1])) out[out.length - 1].sueldo = k[2].trim();
      else if (out.length) out[out.length - 1].enc = k[2].split(',').map(x => x.trim()).filter(x => x && !/^libre$/i.test(x));
    }));
    return out;
  }
  const VACIAS = /^(de|del|la|las|el|los|y|en|a|the|miembro|por|al|san|mungo)$/;
  const FLOJAS = /^(inspe|encar|repor|profe|sueld)/;
  const raices = s => norm(s).split(' ').filter(w => w.length > 2 && !VACIAS.test(w)).map(w => w.slice(0, 5));
  const parecido = (a, b) => { const B = raices(b); return [...new Set(raices(a))].reduce((n, r) => n + (B.includes(r) ? (FLOJAS.test(r) ? .3 : 1) : 0), 0); };
  function mejor(arr, f) { let m = null, p = 0; arr.forEach(x => { const v = f(x); if (v > p) { p = v; m = x; } }); return { x: m, p }; }

  /* ---------- Lectura de las solicitudes ---------- */
  function campo(e) {
    const n = norm(e);
    if (/^nombre del? empleo|^empleo$/.test(n)) return 'empleo';
    if (/^nombre del? cargo|^cargo$/.test(n)) return 'cargo';
    if (/^asignatura/.test(n)) return 'asignatura';
    if (/total/.test(n)) return 'total';
    if (/^categoria/.test(n)) return 'categoria';
    if (/^nivel/.test(n)) return 'nivel';
    if (/^sueldo/.test(n)) return 'sueldo';
    if (/^enlaces? de/.test(n) || /^enlaces?$/.test(n)) return 'rol';
    if (/^resumen/.test(n)) return 'resumen';
    if (/^panel/.test(n)) return 'panel';
    if (/^actividad/.test(n)) return 'actividad';
    if (/^clases? postead/.test(n)) return 'clase';
    if (/notas/.test(n)) return 'notas';
    return 'otro';
  }
  function esNombre(l, conocidos) {
    l = limpio(l).replace(/^[@*:\s]+|[:.*\s]+$/g, '');
    if (!l || l.length > 45 || /\d|grageas|total/i.test(l)) return null;
    if (conocidos.some(c => norm(c) === norm(l))) return l;
    const w = l.split(' ');
    if (w.length < 2 || w.length > 5) return null;
    return w.every(x => /^[A-ZÁÉÍÓÚÑÜ][\wÀ-ſ'’.\-]*$/.test(x) || /^(de|del|la|von|van|da)$/.test(x)) ? l : null;
  }
  function solicitudes(msg, conocidos) {
    const enlaces = [], s = texto(msg.cont, enlaces);
    const marcas = [...s.matchAll(/\{\s*([^{}»\n]{3,45}?)\s*»/g)];
    const out = []; let act = null, pj = msg.autor;
    const cabecera = (bloque, primera) => {
      const ls = bloque.split('\n').map(x => x.trim()).filter((x, i) => primera || i > 0).filter(Boolean);
      return ls.length ? esNombre(ls[ls.length - 1], conocidos) : null;
    };
    marcas.forEach((m, i) => {
      const c = campo(m[1]);
      const valor = s.slice(m.index + m[0].length, i + 1 < marcas.length ? marcas[i + 1].index : s.length);
      if (c === 'empleo' || c === 'cargo' || c === 'asignatura') {
        if (!act || act[c] !== undefined || act.sueldo !== undefined || act.rol !== undefined || act.actividad !== undefined) {
          const prev = i ? s.slice(marcas[i - 1].index + marcas[i - 1][0].length, m.index) : s.slice(0, m.index);
          pj = cabecera(prev, !i) || pj;
          act = { pj, msg, total: null }; out.push(act);
        }
      }
      if (c === 'total') { if (out.length) out[out.length - 1].total = leerGrageas(valor); act = null; return; }
      if (act && c !== 'otro' && act[c] === undefined) {
        act[c] = valor;
        act[c + 'L'] = [...valor.matchAll(/⟦(\d+)⟧/g)].map(x => enlaces[+x[1]]);
      }
    });
    out.forEach((it, i) => {
      it.clave = msg.id + '-' + i;
      it.tipo = it.asignatura !== undefined || it.clase !== undefined ? 'clase' : (it.cargo !== undefined || it.panel !== undefined || it.actividad !== undefined) ? 'cargo' : 'empleo';
      it.nombre = corto(limpio((it.tipo === 'clase' ? it.asignatura : it.tipo === 'cargo' ? (it.cargo !== undefined ? it.cargo : it.empleo) : it.empleo) || 'Sin nombre').split('\n')[0], 70);
      it.monto = leerGrageas(it.sueldo || '');
      it.cat = leerCategoria(it.categoria); it.niv = leerNivel(it.nivel);
      it.ids = [...new Set((it.tipo === 'clase' ? it.claseL || [] : it.rolL || []).map(idTema).filter(Boolean))];
    });
    return out;
  }
  // Busca si un inspector ya contestó a cada solicitud
  function respuestas(items, msgs) {
    const pos = new Map(msgs.map((m, i) => [m.id, i]));
    const conPedido = new Set(items.map(i => i.msg.id));
    items.forEach(it => {
      const n = norm(it.pj).split(' ')[0], desde = pos.get(it.msg.id);
      const sig = items.filter(o => o !== it && mismoPJ(o.pj, it.pj) && pos.get(o.msg.id) > desde).map(o => pos.get(o.msg.id));
      const hasta = sig.length ? Math.min(...sig) : msgs.length;
      for (let k = desde + 1; k < hasta; k++) {
        const m = msgs[k]; if (conPedido.has(m.id)) continue;
        texto(m.cont, []).replace(/\b([A-ZÁÉÍÓÚ])\./g, '$1').split(/[.!?\n]+/).forEach(f => {
          if (!(' ' + norm(f) + ' ').includes(' ' + n + ' ')) return;
          if (/no (?:podemos|puedo|puede|es|cumple|est[aá])|incorrect|lamentabl|desgraciad|deber[aá]s|falta|deneg|rechaz/i.test(f)) it.resp = { ok: false, por: m.autor, id: m.id };
          else if (/correct|agreg|añad|v[aá]lid/i.test(f)) it.resp = { ok: true, por: m.autor, id: m.id };
        });
      }
    });
  }

  /* ---------- Historial: roles ya cobrados en meses anteriores ---------- */
  function mesDelTema(titulo, abierto) {
    const m = norm(titulo).match(/sueldos de ([a-z]+)/); const n = m ? MESES.indexOf(m[1]) : -1;
    if (n < 0 || !abierto) return null;
    return { m: n, a: abierto.getFullYear() - (n > abierto.getMonth() ? 1 : 0) };
  }
  async function historial(actual, cuantos, conocidos, aviso) {
    const ids = [];
    for (let p = 0; ids.length < cuantos && p < 200; p += 50) {
      const d = await pagina(CFG.foroSueldos + (p ? 'p' + p : '') + '-sueldos-mensuales'); if (!d) break;
      const antes = ids.length;
      d.querySelectorAll('a.topictitle').forEach(a => { const i = idTema(a.getAttribute('href')); if (/sueldos de/i.test(a.textContent) && i < actual && !ids.includes(i)) ids.push(i); });
      if (ids.length === antes) break;
    }
    ids.sort((a, b) => b - a).splice(cuantos);
    const out = [];
    for (let k = 0; k < ids.length; k++) {
      const llave = 'avadaSueldos1:' + ids[k]; let g = null;
      try { g = JSON.parse(localStorage.getItem(llave)); } catch (e) { /* sin memoria local */ }
      if (!g || (k < 2 && Date.now() - g.t > 864e5)) {
        aviso('Leyendo sueldos anteriores (' + (k + 1) + ' de ' + ids.length + ')');
        const t = await tema(ids[k]); if (!t) continue;
        const ms = await t.todos(), its = [];
        ms.slice(1).forEach(m => its.push(...solicitudes(m, conocidos)));
        respuestas(its, ms);
        const q = mesDelTema(t.titulo, t.inicio.fecha);
        g = { t: Date.now(), mes: q ? MESES[q.m] + ' ' + q.a : t.titulo, x: its.filter(i => i.tipo !== 'cargo' && i.ids.length).map(i => [i.pj, i.ids, i.resp ? (i.resp.ok ? 1 : 0) : -1, i.tipo]) };
        try { localStorage.setItem(llave, JSON.stringify(g)); } catch (e) { /* sin memoria local */ }
      }
      g.x.forEach(x => out.push({ pj: x[0], ids: x[1], ok: x[2], tipo: x[3], url: '/t' + ids[k] + '-x', mes: g.mes }));
    }
    return out;
  }

  /* ---------- Comprobaciones. Estado: 'mal' | 'duda' | 'bien' | 'nota' ---------- */
  async function revisar(it, C) {
    const v = it.checks = [];
    const pon = (e, t, extra) => v.push(Object.assign({ e, t }, extra));
    if (it.monto === null) pon('mal', 'No indica cuántas grageas cobra.', { motivo: 'falta indicar las grageas del sueldo' });
    if (it.msg.fecha > C.finSiguiente) pon('duda', 'Se pidió el ' + fechaTxt(it.msg.fecha) + ', después del plazo de este tema.');
    if (C.yo && mismoPJ(C.yo, it.pj)) pon('nota', 'Esta solicitud es tuya: debería validarla otro inspector.');

    if (it.tipo === 'cargo') await revisarCargo(it, C, pon);
    else {
      if (it.tipo === 'clase') await revisarClase(it, C, pon);
      else await revisarRol(it, C, pon);
    }
    it.estado = v.some(c => c.e === 'mal') ? 'mal' : v.some(c => c.e === 'duda') ? 'duda' : 'bien';
  }

  function revisarNivel(it, C, pon, cierre) {
    const suyos = C.empleos.filter(e => mismoPJ(e.pj, it.pj));
    const pide = (it.empleo || '') + ' ' + (it.tipo === 'clase' ? norm(it.asignatura).split(' ').map(w => CFG.siglas[w] || w).join(' ') : '');
    let { x: e, p } = mejor(suyos, s => parecido(pide, s.puesto + ' ' + s.detalle));
    if (!suyos.length) { pon('duda', it.pj + ' no figura en el Directorio de Empleos. Puede que ya no tenga el empleo o que use otro nombre.'); return; }
    if (!p) {
      pon('duda', 'El empleo no coincide con lo que figura en el directorio: ' + lista(suyos.map(s => s.puesto + ' (' + NIVELES[s.nivel] + ')')) + '.');
      return;
    }
    const desde = e.desde ? ' desde el ' + fechaTxt(e.desde) : '';
    const despues = e.desde && cierre && e.desde > cierre;
    if (it.cat && e.cat && it.cat !== e.cat && despues) {
      pon('duda', 'Ahora figura como ' + e.puesto + ' (' + NIVELES[e.nivel] + ')' + desde + ', posterior al cierre. Comprueba qué empleo tenía entonces.');
      return;
    }
    if (it.cat && e.cat && it.cat !== e.cat) pon('mal', 'Pone categoría ' + it.cat + ', pero ' + e.puesto + ' es ' + e.cat + '.', { motivo: 'la categoría de ese empleo es ' + e.cat + ', no ' + it.cat });
    if (it.niv < 0) return;
    if (it.niv === e.nivel) {
      if (despues) pon('duda', 'Es ' + NIVELES[e.nivel] + desde + ', después de cerrar el rol (' + fechaTxt(cierre) + '). Se cobra al nivel que tenía al cerrarlo.');
      else pon('bien', 'Directorio: ' + e.puesto + ', ' + NIVELES[e.nivel] + desde + '.');
    } else if (despues) pon('duda', 'Cobra como ' + NIVELES[it.niv] + ' y ahora es ' + NIVELES[e.nivel] + desde + '. Cuadra si al cerrar el rol aún tenía el nivel anterior.');
    else if (it.niv < e.nivel) pon('duda', 'Cobra como ' + NIVELES[it.niv] + ' y en el directorio es ' + NIVELES[e.nivel] + desde + '. Puede ser un rol anterior al ascenso.');
    else pon('mal', 'Cobra como ' + NIVELES[it.niv] + ', pero en el directorio es ' + NIVELES[e.nivel] + desde + '.', { motivo: 'en el directorio de empleos figura a nivel ' + NIVELES[e.nivel] + ', no ' + NIVELES[it.niv] });
  }

  function repetido(it, id, C, pon) {
    const que = it.tipo === 'clase' ? 'esta clase' : 'este rol';
    C.hist.filter(h => h.tipo === it.tipo && h.ids.includes(id) && mismoPJ(h.pj, it.pj) && h.ok !== 0).forEach(h =>
      pon(h.ok === 1 ? 'mal' : 'duda', h.ok === 1 ? 'Ya cobró ' + que + ' en ' + h.mes + '. Puede ser un enlace equivocado.' : 'Ya pidió ' + que + ' en ' + h.mes + '. Mira si se lo aceptaron.', { url: h.url, motivo: (it.tipo === 'clase' ? 'esa clase' : 'ese rol') + ' ya se cobró en ' + h.mes }));
  }

  async function revisarRol(it, C, pon) {
    let cierre = null;
    if (!it.ids.length) pon('mal', 'No hay enlace a ningún tema.', { motivo: 'falta el enlace al rol' });
    for (const id of it.ids) {
      const t = await tema(id);
      if (!t) { pon('duda', 'No pude abrir el tema enlazado. Ábrelo a mano.', { url: '/t' + id + '-x' }); continue; }
      const u = t.ultimo, url = '/t' + id + '-x#' + u.id;
      cierre = !cierre || u.fecha > cierre ? u.fecha : cierre;
      const ficha = t.fin.filter(m => !CFG.cuentasSistema.includes(m.autor)).pop();
      const nom = '«' + corto(t.titulo, 55) + '»: ';
      if (!u.fecha) pon('duda', nom + 'no pude leer la fecha del último mensaje.', { url });
      else if (u.fecha <= C.fin) pon('bien', nom + 'último mensaje el ' + fechaTxt(u.fecha) + ', de ' + u.autor + '.', { url });
      else if (ficha && ficha !== u && ficha.fecha <= C.fin) pon('duda', nom + 'el rol acabó el ' + fechaTxt(ficha.fecha) + ', pero ' + u.autor + ' publicó el ' + fechaTxt(u.fecha) + '. En aventuras se ha denegado antes hasta tener las recompensas puestas.', { url });
      else if (t.clase && u.fecha <= C.topeClase) pon('duda', nom + 'es una clase y cerró el ' + fechaTxt(u.fecha) + '. El margen hasta el día ' + CFG.diaTopeClase + ' está escrito para profesores; decide si vale para este empleo.', { url });
      else pon('mal', nom + 'el último mensaje es del ' + fechaTxt(u.fecha) + ', fuera de ' + C.mesTxt + '.', { url, motivo: 'el tema se cerró el ' + fechaTxt(u.fecha) + ' y para este mes debía estar cerrado antes de terminar ' + MESES[C.mes.m] + '; puede pedirlo en los sueldos de ' + MESES[u.fecha.getMonth()] });
      if (u.fecha && Math.abs(u.fecha - C.fin) < 14 * 36e5) pon('nota', 'Está justo en el cambio de mes: la hora que ves depende de la zona horaria de tu perfil.');
      if (!t.cerrado) pon('nota', 'El tema sigue abierto: confirma que el último mensaje sea un final.', { url });
      const esta = ms => ms.some(m => mismoPJ(m.autor, it.pj));
      if (!esta(t.m0) && !esta(t.fin) && !esta(await t.todos())) pon('duda', it.pj + ' no tiene ningún mensaje en ese tema.', { url });
      if (/quidditch|jugador/i.test(it.empleo || '') && /\bliga\b|escolar|hogwarts/i.test(t.titulo)) pon('duda', 'Parece un partido escolar. La norma dice que los partidos de quidditch de Hogwarts no se cobran como empleo.', { url });
      repetido(it, id, C, pon);
    }
    if (it.cat && it.niv >= 0) {
      const debe = CFG.tabla[it.cat][it.niv];
      if (it.monto === debe) pon('bien', it.cat + ' + ' + NIVELES[it.niv] + ' = ' + debe + ' grageas.');
      else if (it.monto !== null) pon('mal', it.cat + ' + ' + NIVELES[it.niv] + ' son ' + debe + ' grageas y pide ' + it.monto + '.', { motivo: 'corresponden ' + debe + ' grageas y no ' + it.monto });
    } else pon('duda', 'Falta la categoría o el nivel de empleo.');
    revisarNivel(it, C, pon, cierre);
    if (limpio(it.resumen).length < 15) pon('duda', 'Falta el resumen o es demasiado corto.');
    const otros = C.items.filter(o => o !== it && o.tipo === 'empleo' && mismoPJ(o.pj, it.pj) && !(o.resp && !o.resp.ok));
    if (otros.length && !(it.resp && !it.resp.ok)) pon('mal', 'Pide más de un empleo este mes (también ' + lista(otros.map(o => o.nombre)) + '). Solo se cobra uno.', { motivo: 'solo se puede cobrar un empleo por personaje y mes' });
    if (C.items.some(o => o.tipo === 'clase' && mismoPJ(o.pj, it.pj))) pon('duda', 'También cobra una clase este mes. Revisa que no cobre dos veces la parte de empleo.');
  }

  async function revisarClase(it, C, pon) {
    let cierre = null, alumnos = 0, turnos = 0, leidasOk = 0;
    if (C.mes.m === 11) pon('nota', 'Diciembre es mes de vacaciones para los profesores.');
    if (!it.ids.length) pon('mal', 'No hay enlace a la clase.', { motivo: 'falta el enlace a la clase' });
    for (const id of it.ids) {
      const t = await tema(id);
      if (!t) { pon('duda', 'No pude abrir la clase enlazada. Ábrela a mano.', { url: '/t' + id + '-x' }); continue; }
      leidasOk++;
      const a = t.inicio.fecha, u = t.ultimo.fecha, url = '/t' + id + '-x#' + t.ultimo.id, nom = '«' + corto(t.titulo, 45) + '»: ';
      cierre = !cierre || u > cierre ? u : cierre;
      const topeAbrir = new Date(C.mes.a, C.mes.m, CFG.diaTopeClase, 23, 59, 59);
      if (a > topeAbrir) pon('mal', nom + 'se abrió el ' + fechaTxt(a) + ', después del día ' + CFG.diaTopeClase + '.', { url, motivo: 'la clase se abrió después del día ' + CFG.diaTopeClase });
      else if (C.inicio - a > CFG.diasAntesClase * 864e5) pon('duda', nom + 'se abrió el ' + fechaTxt(a) + ', antes de ' + C.mesTxt + '.', { url });
      if (u > C.topeClase) pon('mal', nom + 'el último mensaje es del ' + fechaTxt(u) + ', después del ' + fechaTxt(C.topeClase) + '.', { url, motivo: 'la clase se cerró después del ' + fechaTxt(C.topeClase) });
      else if (a <= topeAbrir) pon('bien', nom + 'del ' + fechaTxt(a) + ' al ' + fechaTxt(u) + ', dentro de plazo.', { url });
      repetido(it, id, C, pon);
      const ms = await t.todos(), prof = ms.filter(m => mismoPJ(m.autor, it.pj)).length;
      if (!prof) pon('duda', it.pj + ' no tiene mensajes en esa clase.', { url });
      turnos = Math.max(turnos, Math.min(prof, CFG.maxTurnosClase));
      alumnos += new Set(ms.map(m => m.autor).filter(n => !mismoPJ(n, it.pj) && !CFG.cuentasSistema.includes(n))).size;
    }
    if (!(it.notasL || []).length) pon('duda', 'No enlaza los deberes, notas o puntos.');
    if (leidasOk) {
      const fila = (leidasOk > 1 ? CFG.plusDosClases : CFG.plusUnaClase).find(f => alumnos <= f[0]);
      const plus = alumnos >= 2 && fila ? fila[1] : 0;
      const base = it.niv >= 0 ? CFG.tabla[it.cat || 'Medio'][it.niv] : 0;
      const debe = base + plus * turnos;
      const cuenta = base + ' de base + ' + plus + ' × ' + turnos + ' turnos (' + alumnos + ' alumnos, ' + leidasOk + (leidasOk > 1 ? ' clases' : ' clase') + ') = ' + debe;
      if (it.monto === debe) pon('bien', cuenta + ' grageas.');
      else if (it.monto !== null) pon('duda', 'Pide ' + it.monto + ' y a mí me sale ' + cuenta + '. Cuenta alumnos y turnos: puedo contar de más a invitados.');
    }
    if (it.niv >= 0) revisarNivel(it, C, pon, cierre);
    if (/suplen/i.test(it.asignatura || '') && it.niv >= 0) pon('nota', 'Es suplencia: la parte de empleo solo se cobra si su empleo tiene relación con la materia.');
  }

  async function revisarCargo(it, C, pon) {
    const pide = it.cargo !== undefined ? it.cargo : it.empleo || '';
    const al = CFG.aliasCargos.find(a => a[0].test(pide));
    const { x: c, p } = al ? mejor(C.cargos, k => parecido(al[1], k.nombre)) : mejor(C.cargos, k => parecido(pide, k.nombre) + parecido(it.panel || '', k.nombre) / 10);
    const nl = (it.actividadL || []).length;
    if (!c || p < .9) pon('duda', 'No encontré este cargo en el Directorio de Cargos.');
    else {
      const n = +(c.sueldo.match(/\d+/) || [0])[0], q = it.monto;
      if (q !== null) {
        if (/publicaci/i.test(c.sueldo)) {
          const arts = q / n;
          if (arts % 1 || arts > CFG.maxArticulos) pon('mal', 'Son ' + n + ' grageas por artículo, con un máximo de ' + CFG.maxArticulos + ' (' + n * CFG.maxArticulos + '). Pide ' + q + '.', { motivo: 'se cobran ' + n + ' grageas por artículo, con un máximo de ' + CFG.maxArticulos });
          else if (nl === arts) pon('bien', arts + ' artículos × ' + n + ' = ' + q + ' grageas.');
          else pon('duda', 'Cobra ' + arts + ' artículos y enlaza ' + nl + '. Cuéntalos en la revista.');
        } else if (/ x /i.test(c.sueldo)) {
          const pr = (c.sueldo.match(/\d+/g) || []).map(Number); let ok = false;
          for (let k = 0; k * pr[0] <= q; k++) if ((q - k * pr[0]) % (pr[1] || pr[0]) === 0) ok = true;
          pon(ok ? 'nota' : 'mal', c.nombre + ': ' + c.sueldo + '. Pide ' + q + ' y enlaza ' + nl + '.', { motivo: 'la cantidad no cuadra con la tarifa del cargo (' + c.sueldo + ')' });
        } else if (/por turno/i.test(c.sueldo)) pon(q % n ? 'mal' : 'nota', c.nombre + ': ' + c.sueldo + '. Pide ' + q + (q % n ? '.' : ', o sea ' + q / n + ' turnos.'), { motivo: 'la cantidad no cuadra con la tarifa del cargo (' + c.sueldo + ')' });
        else if (n) pon(q === n ? 'bien' : 'mal', c.nombre + ': ' + n + ' grageas' + (q === n ? '.' : ' y pide ' + q + '.'), { motivo: 'ese cargo cobra ' + n + ' grageas y no ' + q });
        else pon('duda', c.nombre + ' no tiene un sueldo fijo en el directorio.');
      }
      if (c.enc.some(e => mismoPJ(e, it.pj))) pon('bien', it.pj + ' figura como encargado.');
      else pon('duda', it.pj + ' no figura como encargado (' + (lista(c.enc) || 'plaza libre') + '). Un cargo puede cobrarse con otra cuenta del mismo usuario.');
    }
    if (!nl) pon('duda', 'No enlaza actividad: «' + corto(limpio(it.actividad) || 'vacío', 60) + '».');
    else if (C.verActividad) {
      const mal = []; let ok = 0;
      for (const h of it.actividadL) {
        const id = idTema(h), post = (h.match(/#(\d+)/) || [])[1]; if (!id || !post) continue;
        const d = await pagina(h.replace(/^https?:\/\/[^/]+/, '').replace(/#.*/, ''));
        const m = d && mensajes(d).find(x => x.id === post);
        if (m && m.fecha >= C.inicio && m.fecha <= C.fin) ok++; else mal.push(m ? fechaTxt(m.fecha) : 'no encontrado');
      }
      if (ok) pon('bien', ok + (ok > 1 ? ' enlaces de actividad son de ' : ' enlace de actividad es de ') + C.mesTxt + '.');
      if (mal.length) pon('duda', mal.length + (mal.length > 1 ? ' enlaces de actividad no son de ' : ' enlace de actividad no es de ') + C.mesTxt + ': ' + [...new Set(mal)].join(', ') + '.');
    } else pon('nota', 'Enlaza ' + nl + (nl > 1 ? ' pruebas' : ' prueba') + ' de actividad.');
    const mas = C.items.filter(o => o !== it && o.tipo === 'cargo' && mismoPJ(o.pj, it.pj) && !(o.resp && !o.resp.ok));
    if (mas.length) pon('nota', 'Cobra más de un cargo (también ' + lista(mas.map(o => o.nombre)) + '). El Staff lo permitió en la bitácora del 18 dic 2023, aunque la plantilla y el directorio aún digan lo contrario.');
  }

  /* ---------- Interfaz ---------- */
  const CSS = `
  /* Piel PAM: la misma de la PAA y la Plataforma Avadense Multiuso */
  :host{all:initial;display:block;--bg:#171a2b;--panel:#1e2236;--panel2:#262a42;--oro:#B49768;--titulo:#d6bd8f;--rosa:#cf94a3;--txt:#F1EADF;--sub:#a7a1b6;--linea:rgba(241,234,223,.1);--verde:#93b8a0;--rojo:#d98377;
    --f-t:'Cormorant Garamond','Iowan Old Style',Georgia,serif;--f-c:'Nunito',-apple-system,'Segoe UI',Roboto,sans-serif;
    --estrellas:radial-gradient(1px 1px at 20px 30px,rgba(241,234,223,.55),transparent 60%),radial-gradient(1px 1px at 140px 90px,rgba(241,234,223,.35),transparent 60%),radial-gradient(1.4px 1.4px at 260px 160px,rgba(214,189,143,.6),transparent 60%),radial-gradient(1px 1px at 330px 40px,rgba(241,234,223,.3),transparent 60%),radial-gradient(1px 1px at 90px 230px,rgba(207,148,163,.45),transparent 60%)}
  :host([hidden]),[hidden]{display:none!important}
  *{box-sizing:border-box}
  .r{font:15px/1.5 var(--f-c);color:var(--txt)}
  button,select,textarea,input{font:inherit;color:inherit}
  button{cursor:pointer;background:transparent;border:0;border-radius:999px;padding:8px 18px;font-weight:600;letter-spacing:.01em;color:var(--sub);box-shadow:inset 0 0 0 1px rgba(241,234,223,.16);transition:.2s}
  button:hover{color:var(--txt);background:rgba(241,234,223,.04);box-shadow:inset 0 0 0 1px var(--sub)}
  button:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible,summary:focus-visible,input:focus-visible{outline:2px solid var(--titulo);outline-offset:2px}
  button:disabled{opacity:.5;cursor:default}
  .pr{background:var(--oro);color:#1b1e30;font-weight:700;box-shadow:none}
  .pr:hover:not(:disabled){background:var(--titulo);color:#1b1e30;box-shadow:0 0 18px rgba(214,189,143,.35)}
  a{color:var(--titulo);text-underline-offset:2px}
  h2,h3{font-family:var(--f-t);font-style:italic;font-weight:500;margin:0;line-height:1.1}
  h2{width:fit-content;background:linear-gradient(100deg,#d6bd8f 10%,#F1EADF 50%,#cf94a3 90%);-webkit-background-clip:text;background-clip:text;color:transparent;padding:0 .08em .08em 0}
  .barra{text-align:center;border-radius:16px;padding:24px 22px 20px;margin:0 0 16px;box-shadow:0 0 0 1px var(--linea),0 18px 40px -24px rgba(0,0,0,.6);
    background:var(--estrellas),radial-gradient(600px 260px at 50% -90px,rgba(169,104,121,.22),transparent 70%),var(--bg);background-size:380px 280px,380px 280px,380px 280px,380px 280px,380px 280px,auto,auto}
  .barra h2{font-size:38px;margin:0 auto}
  .luna{display:flex;align-items:center;justify-content:center;margin:10px auto 16px;max-width:260px;color:var(--oro);font-size:13px;line-height:1;background:linear-gradient(90deg,transparent,#8f7a58 30%,transparent 42%,transparent 58%,#8f7a58 70%,transparent) center/100% 1px no-repeat}
  .ops{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;justify-content:center}
  .ops label{display:flex;gap:8px;align-items:center;font-size:14px;color:var(--sub)}
  .ops input{accent-color:var(--oro);width:16px;height:16px;margin:0}
  select{background:var(--panel2);border:0;border-radius:10px;padding:6px 10px;color:var(--txt);box-shadow:inset 0 0 0 1px rgba(241,234,223,.12)}
  .btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:16px}
  .prog{margin-top:14px;font-size:14px;color:var(--sub)}
  .panel{position:fixed;z-index:99990;top:0;right:0;bottom:0;width:min(520px,100vw);display:flex;flex-direction:column;text-align:left;box-shadow:0 0 0 1px var(--linea),-18px 0 40px -14px rgba(0,0,0,.6);
    background:var(--estrellas),radial-gradient(700px 320px at 50% -120px,rgba(169,104,121,.2),transparent 70%),var(--bg);background-size:380px 280px,380px 280px,380px 280px,380px 280px,380px 280px,auto,auto}
  .cab{padding:18px 20px 14px;display:grid;gap:12px;box-shadow:0 1px 0 var(--linea)}
  .cab>div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  .cab>div:first-child{justify-content:space-between;flex-wrap:nowrap}
  .cab h2{font-size:28px}
  .fil{padding:5px 11px;font-size:13px;box-shadow:none}
  .fil[aria-pressed=true]{color:var(--txt);background:rgba(180,151,104,.1);box-shadow:inset 0 0 0 1px rgba(180,151,104,.45)}
  .lis{overflow:auto;flex:1;padding:16px 20px 24px;display:grid;gap:14px;align-content:start;scrollbar-color:#8f7a58 transparent}
  .it{padding:16px;border-radius:16px;display:grid;grid-template-columns:44px 1fr;gap:0 14px;background:linear-gradient(180deg,rgba(241,234,223,.025),transparent),var(--panel);box-shadow:0 0 0 1px var(--linea)}
  .sello{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font:700 18px/1 var(--f-c);background:var(--panel2);box-shadow:0 0 0 1px currentColor}
  .sello.bien{color:var(--verde)}.sello.duda{color:var(--titulo)}.sello.mal{color:var(--rojo)}
  .it h3{font-size:23px;font-weight:600;color:var(--titulo)}
  .it p{margin:2px 0 0}
  .sub{color:var(--sub);font-size:14px}
  ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
  li{display:grid;grid-template-columns:18px 1fr;gap:4px;font-size:14px}
  li b{font-weight:700}
  li.bien b{color:var(--verde)}li.duda b{color:var(--titulo)}li.mal b{color:var(--rojo)}li.nota,li.nota b{color:var(--sub)}
  .res{margin-top:10px;font-size:14px;color:var(--sub);white-space:pre-line}
  .res summary{cursor:pointer}
  .acc{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
  .acc button{padding:5px 13px;font-size:13px}
  .acc [aria-pressed=true].si{background:var(--verde);color:#171a2b;box-shadow:none}
  .acc [aria-pressed=true].no{background:var(--rojo);color:#1b1e30;box-shadow:none}
  .pie{padding:14px 20px 16px;display:grid;gap:10px;background:var(--panel);box-shadow:0 -1px 0 var(--linea)}
  textarea{width:100%;height:104px;resize:vertical;background:var(--panel2);border:0;border-radius:10px;padding:10px 12px;font-size:14px;box-shadow:inset 0 0 0 1px rgba(241,234,223,.12)}
  textarea::placeholder{color:var(--sub);opacity:1}
  .mini{display:flex;gap:12px;align-items:center;border-radius:12px;padding:8px 12px;margin:12px 0 0;text-align:left;font-size:14px;background:var(--panel);box-shadow:0 0 0 1px var(--linea)}
  .mini .sello{width:28px;height:28px;font-size:13px;flex:none}
  .mini span{flex:1}
  .mini button{padding:4px 12px;font-size:13px}
  @media (prefers-reduced-motion:reduce){button{transition:none}}`;
  const SIGNO = { bien: '✓', duda: '?', mal: '✕', nota: '·' };
  function h(tag, at, ...hijos) {
    const e = document.createElement(tag);
    Object.entries(at || {}).forEach(([k, v]) => { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== false) e.setAttribute(k, v === true ? '' : v); });
    hijos.flat().forEach(c => { if (c !== null && c !== undefined && c !== false) e.append(c); });
    return e;
  }
  function caja(...hijos) {
    const host = h('div', { class: 'avada-sueldos' }), s = host.attachShadow({ mode: 'open' }), r = h('div', { class: 'r' }, ...hijos);
    s.append(h('style', {}, CSS), r);
    return { host, r };
  }

  const primero = mensajes(document)[0];
  const tituloEl = document.querySelector('h1') || document.querySelector('.topic-title a');
  const titulo = (tituloEl && /sueldos de/i.test(tituloEl.textContent) ? tituloEl.textContent : document.title).trim();
  if (!/^\W*sueldos de/i.test(titulo) || !primero || document.querySelector('.avada-sueldos')) return;
  const idActual = idTema(location.pathname);
  let S = null, decision = {}, filtro = 'pend';
  const llaveDec = 'avadaSueldosDec:' + idActual;
  try { decision = JSON.parse(localStorage.getItem(llaveDec)) || {}; } catch (e) { /* sin memoria local */ }

  const bIr = h('button', { class: 'pr', onclick: () => correr() }, 'Revisar sueldos');
  const bVer = h('button', { hidden: true, onclick: () => { panel.host.hidden = false; } }, 'Abrir resultados');
  const bNo = h('button', { hidden: true, onclick: () => { cancelado = true; } }, 'Detener');
  const cAct = h('input', { type: 'checkbox' });
  const sHist = h('select', {}, [['0', 'ninguno'], ['6', '6 meses'], ['12', '12 meses'], ['24', '24 meses'], ['999', 'todos']].map(o => h('option', { value: o[0], selected: o[0] === '12' }, o[1])));
  const prog = h('div', { class: 'prog', role: 'status' }, 'Compara cada solicitud con las normas y los directorios. No publica nada.');
  const barra = caja(h('div', { class: 'barra' }, h('h2', {}, 'Revisor de sueldos'), h('div', { class: 'luna', 'aria-hidden': 'true' }, '☾'),
    h('div', { class: 'ops' }, h('label', {}, 'Buscar roles repetidos en', sHist), h('label', {}, cAct, 'Abrir enlaces de actividad')),
    h('div', { class: 'btns' }, bIr, bNo, bVer), prog));
  // Letras de la PAA: la hoja va en la página porque dentro del panel no cargan
  document.head.append(h('link', { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/gh/jesleytherabbit-prog/misiones@main/fuentes-foro.css' }));
  const post0 = document.querySelector('.post'); post0.parentNode.insertBefore(barra.host, post0);
  const panel = caja(); panel.host.hidden = true; document.body.append(panel.host);

  async function correr() {
    cancelado = false; leidas = 0; bIr.disabled = true; bNo.hidden = false;
    let fase = 'Leyendo este tema';
    alLeer = aviso => { prog.textContent = aviso || fase + '… ' + leidas + ' páginas leídas'; };
    try {
      paginas.clear(); temas.clear(); alLeer();
      const t = await tema(idActual), ms = await t.todos(), mes = mesDelTema(t.titulo, t.inicio.fecha);
      if (!mes) throw new Error('No reconozco el mes en el título del tema.');
      fase = 'Leyendo los directorios'; alLeer();
      const empleos = await leerEmpleos(), cargos = await leerCargos();
      const conocidos = [...new Set([...empleos.map(e => e.pj), ...cargos.flatMap(c => c.enc), ...ms.map(m => m.autor)])];
      const items = []; ms.slice(1).forEach(m => items.push(...solicitudes(m, conocidos)));
      respuestas(items, ms);
      const C = {
        items, empleos, cargos, mes, mesTxt: MESES[mes.m] + ' de ' + mes.a, verActividad: cAct.checked,
        yo: window._userdata && window._userdata.username, inicio: new Date(mes.a, mes.m, 1), fin: new Date(mes.a, mes.m + 1, 0, 23, 59, 59),
        finSiguiente: new Date(mes.a, mes.m + 2, 0, 23, 59, 59), topeClase: new Date(mes.a, mes.m + 1, CFG.diaTopeClase, 23, 59, 59), hist: []
      };
      if (+sHist.value) C.hist = await historial(idActual, +sHist.value, conocidos, x => { fase = x; alLeer(); });
      for (let i = 0; i < items.length; i++) { fase = 'Revisando ' + (i + 1) + ' de ' + items.length + ': ' + items[i].pj; alLeer(); await revisar(items[i], C); }
      // Total declarado frente a la suma del mensaje
      ms.forEach(m => {
        let ac = 0; items.filter(i => i.msg.id === m.id).forEach(i => {
          ac += i.monto || 0;
          if (i.total !== null) { if (i.total !== ac) { i.checks.push({ e: 'duda', t: 'El total dice ' + i.total + ' y lo anterior suma ' + ac + '.' }); if (i.estado === 'bien') i.estado = 'duda'; } ac = 0; }
        });
      });
      S = C; prog.textContent = items.length + ' solicitudes revisadas (' + leidas + ' páginas leídas).';
      bVer.hidden = false; panel.host.hidden = false; pintar(); marcar();
      window.__avadaSueldos = S;
    } catch (e) {
      prog.textContent = cancelado ? 'Revisión detenida.' : 'No se pudo terminar: ' + e.message;
    }
    bIr.disabled = false; bNo.hidden = true;
  }

  const palabra = it => it.estado === 'mal' ? 'No cumple' : it.estado === 'duda' ? 'Revisar a mano' : it.tipo === 'empleo' ? 'Datos correctos, falta leer el rol' : 'Datos correctos';
  function decidir(it, v) {
    if (decision[it.clave] === v) delete decision[it.clave]; else decision[it.clave] = v;
    try { localStorage.setItem(llaveDec, JSON.stringify(decision)); } catch (e) { /* sin memoria local */ }
    pintar();
  }
  function borrador() {
    const pjs = [...new Set(S.items.filter(i => decision[i.clave]).map(i => i.pj))], ok = [], partes = [];
    pjs.forEach(pj => {
      const m = S.items.filter(i => i.pj === pj && decision[i.clave]), si = m.filter(i => decision[i.clave] === 'si'), no = m.filter(i => decision[i.clave] === 'no');
      if (!no.length) { ok.push(pj); return; }
      no.forEach(i => {
        const mot = i.checks.filter(c => c.e === 'mal' && c.motivo).map(c => c.motivo);
        partes.push('[b]' + pj + '[/b], no podemos aceptar el sueldo de ' + i.nombre + ' porque ' + (lista([...new Set(mot)]) || '(escribe el motivo)') + '.');
      });
      if (si.length) partes.push('[b]' + pj + '[/b], sí es correcto lo de ' + lista(si.map(i => i.nombre)) + ' y puedes agregarlo a tu bóveda.');
    });
    if (ok.length) partes.unshift('[b]' + lista(ok) + '[/b], ' + (ok.length > 1 ? 'sus sueldos son correctos y pueden agregarlos a sus bóvedas. ¡Que los disfruten!' : 'tu sueldo es correcto y puedes agregarlo a tu bóveda. ¡Que lo disfrutes!'));
    return partes.join('\n\n');
  }
  function pintar() {
    const viejo = panel.r.querySelector('.lis'), y = viejo ? viejo.scrollTop : 0;
    const pend = S.items.filter(i => !i.resp), n = e => S.items.filter(i => i.estado === e).length;
    if (filtro === 'pend' && !pend.length) filtro = 'todas';
    const F = { pend: ['Sin responder ' + pend.length, i => !i.resp], todas: ['Todas ' + S.items.length, () => true], mal: ['No cumplen ' + n('mal'), i => i.estado === 'mal'], duda: ['Revisar ' + n('duda'), i => i.estado === 'duda'], bien: ['Correctas ' + n('bien'), i => i.estado === 'bien'] };
    const area = h('textarea', { 'aria-label': 'Borrador de respuesta', placeholder: 'Marca Aprobar o Denegar y aquí se arma la respuesta.' }); area.value = borrador();
    const bCop = h('button', { class: 'pr', onclick: async () => {
      try { await navigator.clipboard.writeText(area.value); } catch (e) { area.select(); document.execCommand('copy'); }
      bCop.textContent = 'Copiado'; setTimeout(() => { bCop.textContent = 'Copiar respuesta'; }, 1500);
    } }, 'Copiar respuesta');
    const ver = S.items.filter(F[filtro][1]);
    panel.r.replaceChildren(h('div', { class: 'panel', role: 'dialog', 'aria-label': 'Resultados de la revisión' },
      h('div', { class: 'cab' }, h('div', {}, h('h2', {}, 'Sueldos de ' + S.mesTxt), h('button', { onclick: () => { panel.host.hidden = true; } }, 'Cerrar')),
        h('div', {}, Object.keys(F).map(k => h('button', { class: 'fil', 'aria-pressed': String(filtro === k), onclick: () => { filtro = k; pintar(); } }, F[k][0])))),
      h('div', { class: 'lis' }, ver.length ? ver.map(ficha) : h('p', {}, 'No hay solicitudes en este grupo.')),
      h('div', { class: 'pie' }, area, h('div', {}, bCop))));
    panel.r.querySelector('.lis').scrollTop = y;
  }
  function ficha(it) {
    const d = decision[it.clave], orden = { mal: 0, duda: 1, bien: 2, nota: 3 }, res = limpio(it.resumen);
    return h('div', { class: 'it ' + it.estado, id: 'f' + it.clave },
      h('div', { class: 'sello ' + it.estado, title: palabra(it) }, SIGNO[it.estado]),
      h('div', {}, h('h3', {}, it.pj), h('p', {}, it.nombre + ' · ' + (it.monto === null ? '?' : it.monto) + ' grageas'),
        h('p', { class: 'sub' }, palabra(it) + (it.resp ? '. Ya ' + (it.resp.ok ? 'aceptado' : 'denegado') + ' por ' + it.resp.por : '')),
        h('ul', {}, [...it.checks].sort((a, b) => orden[a.e] - orden[b.e]).map(c => h('li', { class: c.e }, h('b', { 'aria-hidden': 'true' }, SIGNO[c.e]), h('span', {}, c.t, c.url ? ' ' : null, c.url ? h('a', { href: c.url, target: '_blank', rel: 'noopener' }, 'Abrir') : null)))),
        res ? h('details', { class: 'res' }, h('summary', {}, 'Leer el resumen'), res) : null,
        h('div', { class: 'acc' },
          h('button', { class: 'si', 'aria-pressed': String(d === 'si'), onclick: () => decidir(it, 'si') }, 'Aprobar'),
          h('button', { class: 'no', 'aria-pressed': String(d === 'no'), onclick: () => decidir(it, 'no') }, 'Denegar'),
          h('button', { onclick: () => { const p = document.getElementById('p' + it.msg.id); if (p) p.scrollIntoView({ block: 'start' }); else window.open('/t' + idActual + '-x#' + it.msg.id, '_blank'); } }, 'Ver mensaje'))));
  }
  function marcar() { // sello debajo de cada solicitud visible en la página
    document.querySelectorAll('.avada-mini').forEach(e => e.remove());
    S.items.forEach(it => {
      const p = document.getElementById('p' + it.msg.id), c = p && p.querySelector('.content'); if (!c) return;
      const k = caja(h('div', { class: 'mini' }, h('div', { class: 'sello ' + it.estado }, SIGNO[it.estado]), h('span', {}, it.pj + ', ' + it.nombre + ': ' + palabra(it).toLowerCase()),
        h('button', { onclick: () => { filtro = 'todas'; panel.host.hidden = false; pintar(); const f = panel.r.querySelector('[id="f' + it.clave + '"]'); if (f) f.scrollIntoView({ block: 'start' }); } }, 'Ver detalle')));
      k.host.className = 'avada-mini'; c.append(k.host);
    });
  }
})();
