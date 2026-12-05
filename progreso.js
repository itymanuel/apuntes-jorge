/* progreso.js · «Mis notas» de Estudios de Jorge
   Guarda cada intento de examen (nota, respuestas, si cuenta para la media) en este navegador.
   Se carga en TODAS las páginas (lo inyecta _generadores/retocar_web.py antes de </body>, con defer).
   Si la página no es un examen conocido, no hace nada. Nunca debe romper una página: todo va en try/catch.
   Nota técnica: _generadores/LEEME-progreso.md */
(function () {
'use strict';
var KEY = 'ej-progreso-v1';
var LIMITE = 3000000;          /* caracteres como máximo para esta clave (localStorage suele dar unos 5 millones en total) */
var VERSION = 1;

/* ===================================================================== utilidades */
function safe(fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { if (window.EJ_PROGRESO_DEBUG) console.error('[progreso]', e); } }; }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
var DEC = document.createElement('textarea');
function strip(h) { if (h == null) return ''; DEC.innerHTML = String(h).replace(/<sub>(.*?)<\/sub>/g, '$1').replace(/<sup>(.*?)<\/sup>/g, '$1').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ''); return DEC.value.replace(/\s+/g, ' ').trim(); }
function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
function cut(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function num(s) { var m = String(s).replace(/\s/g, '').match(/-?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : NaN; }
function r2(x) { return Math.round(x * 100) / 100; }
function fmt(x) { if (x == null || isNaN(x)) return '—'; return String(r2(x)).replace('.', ','); }
function nuevoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* ===================================================================== ubicación de la página */
var SCRIPT = document.currentScript || $$('script[src$="progreso.js"]').pop();
var ROOT = SCRIPT ? SCRIPT.src.replace(/progreso\.js(\?.*)?$/, '') : '';
var PATH = (function () {
  var h = location.href.split('#')[0].split('?')[0];
  var p = ROOT && h.indexOf(ROOT) === 0 ? h.slice(ROOT.length) : h.replace(/^.*?\/web\//, '');
  try { p = decodeURIComponent(p); } catch (e) {}
  if (!p || /\/$/.test(p)) p += 'index.html';
  return p;
})();
var REL = new Array(PATH.split('/').length).join('../');   /* de esta página a la raíz de web/ */

/* ===================================================================== asignaturas y bloques */
var ASIG = {
  quimica: { n: 'Química', h: 215 }, lengua: { n: 'Lengua', h: 340 }, ingles: { n: 'Inglés', h: 150 },
  tecnologia: { n: 'Tecnología', h: 28 }, ef: { n: 'Educación Física', h: 275 }
};
var BLOQUES = [
  [/^quimica\/formulacion\//, 'quimica', 'Formulación inorgánica'],
  [/^quimica\/materia\//, 'quimica', 'Tema 2 · Naturaleza de la materia'],
  [/^quimica\/cuantitativos\//, 'quimica', 'Tema 3 · Aspectos cuantitativos'],
  [/^quimica\/global\//, 'quimica', 'Global del trimestre'],
  [/^quimica\/organica\//, 'quimica', 'Formulación orgánica'],
  [/^lengua\/ortografia\//, 'lengua', 'Ortografía · Caza-errores'],
  [/^lengua\/palabras\//, 'lengua', 'Formación de palabras'],
  [/^ingles\/gramatica\//, 'ingles', 'Gramática'],
  [/^ingles\/fonetica\//, 'ingles', 'Fonética'],
  [/^ingles\/examenes\//, 'ingles', 'Exámenes PAU completos'],
  [/^ingles\/vocabulario\//, 'ingles', 'Vocabulario'],
  [/^tecnologia\//, 'tecnologia', 'Test · Materiales y fabricación'],
  [/^ef\//, 'ef', 'Test · Temas 1 y 2']
];
function bloqueDe(p) { for (var i = 0; i < BLOQUES.length; i++) if (BLOQUES[i][0].test(p)) return { asig: BLOQUES[i][1], bloque: BLOQUES[i][2] }; return { asig: 'otras', bloque: 'Otras' }; }

/* ===================================================================== almacenamiento */
function vacio() { return { v: VERSION, a: [], meta: {}, recortados: 0 }; }
function load() {
  try {
    var d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!d || !Array.isArray(d.a)) return vacio();
    d.meta = d.meta || {}; d.recortados = d.recortados || 0; return d;
  } catch (e) { return vacio(); }
}
/* Guarda. Si no cabe, quita primero el detalle de respuestas de los intentos más antiguos (nunca las notas). */
function save(d) {
  var lim = window.EJ_PROGRESO_LIMITE || LIMITE;
  var s = JSON.stringify(d);
  if (s.length > lim * 0.9) { recortar(d, lim * 0.75); s = JSON.stringify(d); }
  for (var intento = 0; intento < 8; intento++) {
    try { localStorage.setItem(KEY, s); return true; }
    catch (e) { if (!recortar(d, s.length * 0.7)) break; s = JSON.stringify(d); }
  }
  return false;
}
function recortar(d, objetivo) {
  var orden = d.a.filter(function (x) { return x.ej && x.ej.length; }).sort(function (a, b) { return a.fecha - b.fecha; });
  var len = JSON.stringify(d).length, hecho = false;
  for (var i = 0; i < orden.length && len > objetivo; i++) {
    len -= JSON.stringify(orden[i].ej).length;
    delete orden[i].ej; orden[i].sinDetalle = 1; d.recortados = (d.recortados || 0) + 1; hecho = true;
  }
  return hecho;
}
function notaMedia(x) { return x.suspenso ? Math.min(x.nota, 4) : x.nota; }
function media(lista) { var c = lista.filter(function (x) { return x.cuenta && typeof x.nota === 'number'; }); if (!c.length) return null; var s = 0; c.forEach(function (x) { s += notaMedia(x); }); return s / c.length; }
/* media general = media de las medias de cada asignatura (todas pesan lo mismo) */
function mediaGeneral(lista) {
  var por = {}; lista.forEach(function (x) { (por[x.asig] = por[x.asig] || []).push(x); });
  var ms = Object.keys(por).map(function (k) { return media(por[k]); }).filter(function (m) { return m !== null; });
  if (!ms.length) return null; var s = 0; ms.forEach(function (m) { s += m; }); return s / ms.length;
}
function colorNota(n) { return n == null ? '' : n < 5 ? 'r' : n < 7 ? 'a' : 'v'; }
/* fusiona otro conjunto de datos (importar): por id; si existe en los dos, gana el modificado más tarde */
function fusionar(d, otro) {
  var r = { nuevos: 0, actualizados: 0 };
  if (!otro || !Array.isArray(otro.a)) throw new Error('formato');
  var idx = {}; d.a.forEach(function (x, i) { idx[x.id] = i; });
  otro.a.forEach(function (x) {
    if (!x || !x.id || typeof x.nota !== 'number') return;
    if (idx[x.id] === undefined) { d.a.push(x); idx[x.id] = d.a.length - 1; r.nuevos++; }
    else { var y = d.a[idx[x.id]]; if ((x.mod || 0) > (y.mod || 0)) { if (!x.ej && y.ej) x.ej = y.ej; d.a[idx[x.id]] = x; r.actualizados++; } }
  });
  return r;
}

var API = window.EJProgreso = {
  KEY: KEY, ASIG: ASIG, load: load, save: save, media: media, mediaGeneral: mediaGeneral, notaMedia: notaMedia,
  fmt: fmt, colorNota: colorNota, fusionar: fusionar, bloqueDe: bloqueDe, PATH: PATH, REL: REL,
  setCuenta: function (id, v) { var d = load(); d.a.forEach(function (x) { if (x.id === id) { x.cuenta = !!v; x.mod = Date.now(); } }); return save(d); }
};

/* ===================================================================== sesión de la página: crear / actualizar intentos */
var slots = {};          /* slot -> id del intento abierto en esta visita */
var primeraEntrada = null;
document.addEventListener('input', function (e) { if (primeraEntrada === null && !(e.target && e.target.closest && e.target.closest('[data-ej]'))) primeraEntrada = Date.now(); }, true);
var claveActual = null, tituloActual = '';

function report(r) {
  var slot = r.slot || 'main', bd = bloqueDe(PATH), d = load(), ahora = Date.now();
  var nota = Math.max(0, Math.min(10, r2(r.nota)));
  if (isNaN(nota)) return;
  var ej = (r.ej || []).filter(Boolean).map(function (x) {
    return [cut(x[0], 180), cut(x[1], 400), cut(x[2], 220), x[3] == null ? null : r2(+x[3])];
  });
  var campos = {
    asig: r.asig || bd.asig, bloque: r.bloque || bd.bloque, titulo: cut(r.titulo || document.title, 120),
    url: r.url || PATH, examen: r.key || PATH, nota: nota, ok: r.ok == null ? null : r2(r.ok), total: r.total == null ? null : r.total,
    tipo: r.tipo === 'practica' ? 'practica' : 'examen', suspenso: r.suspenso ? 1 : 0, notaTxt: r.notaTxt || '', ej: ej
  };
  var x = null;
  if (r.uid) x = d.a.filter(function (y) { return y.uid === r.uid; })[0] || null;
  else if (slots[slot]) x = d.a.filter(function (y) { return y.id === slots[slot]; })[0] || null;
  if (!x && r.noCrear) return;
  var nuevo = !x;
  if (x) {
    var antes = JSON.stringify([x.nota, x.ok, x.total, x.suspenso, x.notaTxt, x.ej, x.titulo]);
    var despues = JSON.stringify([campos.nota, campos.ok, campos.total, campos.suspenso, campos.notaTxt, campos.ej, campos.titulo]);
    if (antes === despues) { slots[slot] = x.id; return; }
    for (var k in campos) x[k] = campos[k];
    if (x.sinDetalle) delete x.sinDetalle;
    x.mod = ahora;
  } else {
    x = campos; x.id = nuevoId(); x.fecha = ahora; x.mod = ahora; x.cuenta = campos.tipo === 'examen';
    if (r.uid) x.uid = r.uid;
    var dur = r.dur != null ? r.dur : (primeraEntrada ? (ahora - primeraEntrada) / 1000 : null);
    if (dur != null && dur > 0 && dur < 6 * 3600) x.dur = Math.round(dur);
    d.a.push(x);
  }
  if (!x.suspenso) delete x.suspenso; if (!x.notaTxt) delete x.notaTxt; if (x.ok == null) delete x.ok; if (x.total == null) delete x.total;
  slots[slot] = x.id;
  save(d);
  UI.guardado(x, nuevo, r.anchor);
  UI.barra();
}
function close(slot) {
  slot = slot || 'main';
  if (slots[slot]) { UI.quitarAviso(slots[slot]); delete slots[slot]; }
  primeraEntrada = null;
}
function meta(k, v) { var d = load(); if (v === undefined) return d.meta[k]; if (v === null) delete d.meta[k]; else d.meta[k] = v; save(d); }
function setKey(k, t) { if (k !== claveActual) { claveActual = k; tituloActual = t || ''; UI.barra(); } }

/* vigila cambios en un nodo, ignorando los que hace esta propia biblioteca */
function watch(target, opts, fn, inmediato) {
  if (!target) return;
  var t = null, f = safe(fn);
  new MutationObserver(function (muts) {
    var ajenos = muts.some(function (m) { var n = m.target, e = n.nodeType === 1 ? n : n.parentNode; return !(e && e.closest && e.closest('[data-ej]')) && !Array.prototype.some.call(m.addedNodes, function (a) { return a.nodeType === 1 && a.hasAttribute('data-ej'); }) && !Array.prototype.some.call(m.removedNodes, function (a) { return a.nodeType === 1 && a.hasAttribute('data-ej'); }); });
    if (!ajenos) return;
    if (inmediato) { f(); return; }
    clearTimeout(t); t = setTimeout(f, 120);
  }).observe(target, opts);
  setTimeout(f, 0);
}
/* tras el clic (deja que el motor actúe primero) */
function tras(test, fn, ms) {
  var f = safe(fn);
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('button,a,input,label') : null;
    if (!el || el.closest('[data-ej]')) return;
    try { if (!test(el, e)) return; } catch (er) { return; }
    setTimeout(function () { f(el); }, ms || 60);
  }, true);
}

/* ===================================================================== interfaz en las páginas de examen */
var UI = (function () {
  var css = '[data-ej]{font:14px/1.45 system-ui,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none}' +
    '.ej-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:6px 16px;background:rgba(128,134,160,.14);border-bottom:1px solid rgba(128,134,160,.32);color:inherit;position:relative;z-index:59}' +
    '.ej-bar a,.ej-av a{color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:2px}' +
    '.ej-bar .ej-sp{flex:1}.ej-n{display:inline-block;min-width:2.2em;text-align:center;padding:0 7px;border-radius:9px;font-weight:700;color:#fff;background:#5a6279}' +
    '.ej-n.r{background:#c62828}.ej-n.a{background:#a85d00}.ej-n.v{background:#2e7d32}' +
    '.ej-av{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:12px 0;padding:10px 14px;border-radius:10px;border:1.5px solid rgba(46,125,50,.55);background:rgba(46,125,50,.1);color:inherit;box-sizing:border-box;max-width:100%}' +
    '.ej-av label{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-weight:600}.ej-av input{width:18px;height:18px;margin:0;accent-color:#2e7d32}' +
    '.ej-av.ej-toast{position:fixed;left:12px;right:12px;bottom:12px;margin:0 auto;max-width:34rem;z-index:9999;background:#1f3d24;color:#fff;border-color:#2e7d32;box-shadow:0 6px 24px rgba(0,0,0,.3)}' +
    '.ej-av .ej-x{margin-left:auto;background:none;border:0;color:inherit;font-size:18px;cursor:pointer;padding:0 4px}';
  function estilo() { if (document.getElementById('ej-css')) return; var s = document.createElement('style'); s.id = 'ej-css'; s.setAttribute('data-ej', ''); s.textContent = css; document.head.appendChild(s); }
  function pill(n) { return '<span class="ej-n ' + colorNota(n) + '">' + fmt(n) + '</span>'; }
  var bar = null, activo = false, avisos = {};
  function montar() {
    activo = true; estilo();
    bar = document.createElement('div'); bar.className = 'ej-bar'; bar.setAttribute('data-ej', ''); bar.setAttribute('role', 'status');
    var home = $$('body > a').filter(function (a) { return /Índice principal/.test(a.textContent); })[0];
    if (home) home.insertAdjacentElement('afterend', bar); else document.body.insertBefore(bar, document.body.firstChild);
    pintar();
  }
  function pintar() {
    if (!bar) return;
    var d = load(), lista, que;
    if (claveActual) { lista = d.a.filter(function (x) { return x.examen === claveActual; }); que = tituloActual ? 'Tus intentos en «' + esc(cut(tituloActual, 40)) + '»' : 'Tus intentos en este examen'; }
    else { lista = d.a.filter(function (x) { return x.url.split('#')[0] === PATH; }); que = 'Tus intentos en esta página'; }
    lista.sort(function (a, b) { return a.fecha - b.fecha; });
    var h = '';
    if (!lista.length) h = '<span>' + que + ': todavía ninguno guardado.</span>';
    else {
      var ult = lista[lista.length - 1], m = media(lista);
      h = '<span>' + que + ': <b>' + lista.length + '</b></span><span>Última nota ' + pill(ult.nota) + (ult.suspenso ? ' (suspenso)' : '') + '</span>' +
        '<span>Media de los que cuentan ' + (m === null ? '<b>—</b>' : pill(m)) + '</span>';
    }
    bar.innerHTML = h + '<span class="ej-sp"></span><a href="' + REL + 'progreso.html">📊 Mis notas</a>';
  }
  function aviso(x) {
    return '<span>✔ <b>Guardado en Mis notas</b> · nota ' + pill(x.nota) + (x.suspenso ? ' (suspenso: cuenta como 4 como máximo)' : '') + '</span>' +
      '<label><input type="checkbox" data-id="' + x.id + '"' + (x.cuenta ? ' checked' : '') + '> Cuenta para nota</label><a href="' + REL + 'progreso.html">Ver mis notas</a>';
  }
  function guardado(x, nuevo, anchor) {
    if (!activo) montar();
    var el = avisos[x.id];
    if (anchor && anchor.isConnected) {
      if (!el || el.classList.contains('ej-toast') || !el.isConnected || el.previousElementSibling !== anchor) {
        if (el) el.remove();
        el = document.createElement('div'); el.className = 'ej-av'; el.setAttribute('data-ej', ''); el.setAttribute('role', 'status');
        anchor.insertAdjacentElement('afterend', el); avisos[x.id] = el;
      }
    } else {
      if (!el || !el.isConnected) {
        if (!nuevo) return;
        el = document.createElement('div'); el.className = 'ej-av ej-toast'; el.setAttribute('data-ej', ''); el.setAttribute('role', 'status');
        document.body.appendChild(el); avisos[x.id] = el;
        setTimeout(function () { if (el.isConnected && !el.matches(':hover') && !el.contains(document.activeElement)) el.remove(); }, 7000);
      }
    }
    el.innerHTML = aviso(x) + (el.classList.contains('ej-toast') ? '<button type="button" class="ej-x" aria-label="Cerrar">×</button>' : '');
  }
  function quitarAviso(id) { var el = avisos[id]; if (el) { el.remove(); delete avisos[id]; } }
  document.addEventListener('change', safe(function (e) {
    var c = e.target; if (!c.matches || !c.matches('.ej-av input[data-id]')) return;
    API.setCuenta(c.getAttribute('data-id'), c.checked); pintar();
  }));
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.ej-x'); if (b) b.closest('.ej-av').remove(); });
  window.addEventListener('storage', safe(function (e) { if (e.key === KEY) pintar(); }));
  return { montar: montar, barra: safe(pintar), guardado: safe(guardado), quitarAviso: safe(quitarAviso) };
})();

/* ===================================================================== adaptadores (uno por motor de examen) */
var api = { report: safe(report), close: safe(close), meta: meta, setKey: setKey, watch: watch, tras: tras };
var A = [];

/* --- 1-4. Química: formulación (examen/final), práctica de materia y cuantitativos, examen real, global ---
   Todos tienen #check, #reset y #result (oculto hasta corregir). Las variables del motor son globales. */
A.push({
  test: /^quimica\/(formulacion\/(examen|final)-\d+|materia\/examen-\d+|cuantitativos\/examen(-real)?-\d+|global\/examen-\d+)\.html$/,
  init: function () {
    var res = $('#result'); if (!res) return;
    var titulo = txt($('header h1')) || document.title;
    setKey(PATH, titulo);
    watch(res, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true, characterData: true }, function () {
      if (res.hidden) { close(); return; }
      var r = /formulacion/.test(PATH) ? leeFormul() : /global/.test(PATH) ? leeGlobal() : /examen-real/.test(PATH) ? leeReal() : leePractica();
      if (!r) return;
      r.titulo = titulo; r.key = PATH; r.anchor = res; report(r);
    });
  }
});
function leeFormul() {
  if (typeof QS === 'undefined' || typeof auto === 'undefined') return null;
  var ej = QS.map(function (q, i) { return [strip(q.p), (typeof givens !== 'undefined' && givens[i]) || '', q.a[0], (auto[i] || forced[i]) ? 1 : 0]; });
  var ok = ej.filter(function (x) { return x[3]; }).length;
  return { nota: ok / QS.length * 10, ok: ok, total: QS.length, ej: ej };
}
function leePractica() {
  if (typeof QS === 'undefined' || typeof score !== 'function') return null;
  var tot = 0;
  var ej = QS.map(function (q, i) {
    var s = score(i), g = given(i), r; tot += s;
    r = q.t === 'mc' ? (g < 0 ? '' : strip(q.o[g])) : String(g);
    var x = document.getElementById('x' + (i + 1)); if (x && x.value.trim()) r += ' · Explicación: ' + x.value;
    var c = q.t === 'free' ? strip(q.m) : strip(correct(i));
    return [strip(q.p), r, c, s];
  });
  return { nota: tot / QS.length * 10, ok: r2(tot), total: QS.length, ej: ej };
}
function ejReal(q, i, pref) {
  var n = i + 1;
  var r = q.res.map(function (rr, k) { var el = document.getElementById('r' + n + '_' + k); return rr.l + ': ' + ((el && el.value.trim()) || '(vacía)'); }).join(' · ');
  var x = document.getElementById('x' + n); if (x && x.value.trim()) r += (r ? ' · ' : '') + 'Desarrollo: ' + x.value;
  var c = q.res.map(function (rr) { return rr.l + ': ' + (rr.k === 'num' ? String(rr.v).replace('.', ',') + (rr.u && rr.u[0] ? ' ' + rr.u[0] : '') : rr.a[0]); }).join(' · ') || strip(q.sol);
  return [(pref || '') + strip(q.p), r, c, scoreEx(i) / 2];
}
function leeReal() {
  if (typeof QS === 'undefined' || typeof scoreEx !== 'function') return null;
  var t = 0, ej = QS.map(function (q, i) { t += scoreEx(i); return ejReal(q, i, 'Ejercicio ' + (i + 1) + ': '); });
  return { nota: t, ej: ej };
}
function leeGlobal() {
  if (typeof FQ === 'undefined' || typeof FST === 'undefined' || typeof scoreEx !== 'function') return null;
  var fc = 0, ej = [];
  FQ.forEach(function (q, i) { var st = FST[i] || {}, el = document.getElementById('fr' + i); if (st.ok) fc++; ej.push(['Formulación ' + (i + 1) + ': ' + strip(q.p), el ? el.value : '', q.a[0], st.ok ? 1 : 0]); });
  var t = 0; QS.forEach(function (q, i) { t += scoreEx(i); ej.push(ejReal(q, i, 'Ejercicio ' + (i + 1) + ': ')); });
  var sus = fc < 18;
  return { nota: t, suspenso: sus, ej: ej, notaTxt: sus ? 'Suspenso por formulación (' + fc + ' de 20). Parte 2: ' + fmt(t) + ' de 10' : fmt(t) + ' de 10 (formulación ' + fc + ' de 20)' };
}

/* --- 5. Formulación orgánica: exámenes (ORG.exam), examen de mezclas a tu medida, repaso de falladas y práctica libre (ORG.quiz) ---
   Con la chuleta abierta durante el examen (body[data-chuleta="1"]) el intento se guarda como práctica.
   «Repetir solo las falladas» (#rep, #presult, preguntas con prefijo p: #pq0, #pr0, pc0; ORG.repQS) es otro intento, de práctica. */
function orgEnun(q) { return q.t === 'n' ? 'Nombra el compuesto dibujado (' + (q.fl || 'orgánica') + ')' + (q.lf ? ': ' + q.lf : '') : q.t === 'f' ? 'Formula: ' + q.n : 'Elige el dibujo de ' + q.n; }
function orgCorr(q) { return q.t === 'n' ? q.n : q.t === 'f' ? q.lf : 'dibujo ' + 'ABCD'[(q._ord || [0]).indexOf(0)]; }
function orgResp(q, i, root, pre) {
  pre = pre || '';
  if (q.t === 'c') { var x = (root || document).querySelector('input[name="' + pre + 'c' + i + '"]:checked'); return x ? 'dibujo ' + 'ABCD'[(q._ord || []).indexOf(+x.value)] : ''; }
  var el = (root || document).querySelector('#' + pre + 'r' + i); return el ? el.value : '';
}
function orgLee(Q, pre) {
  var ej = Q.map(function (q, i) { var c = document.getElementById(pre + 'q' + i); return [orgEnun(q), orgResp(q, i, null, pre), orgCorr(q), c && c.classList.contains('ok') ? 1 : 0]; });
  var ok = ej.filter(function (x) { return x[3]; }).length;
  return { nota: ok / Q.length * 10, ok: ok, total: Q.length, ej: ej };
}
function orgExamen(getQS, getTitulo) {
  var res = $('#result'); if (!res) return;
  setKey(PATH, getTitulo());
  watch(res, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true }, function () {
    if (res.hidden) { close(); return; }
    var Q = getQS(); if (!Q || !Q.length) return;
    var r = orgLee(Q, ''), ch = document.body.getAttribute('data-chuleta') === '1', t = getTitulo();
    r.key = PATH; r.titulo = t + (ch ? ' (con chuleta)' : ''); r.tipo = ch ? 'practica' : 'examen'; r.anchor = res;
    report(r);
  });
  var pres = $('#presult');
  if (pres) watch(pres, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true }, function () {
    if (pres.hidden) { close('rep'); return; }
    var Q = window.ORG && ORG.repQS; if (!Q || !Q.length) return;
    var r = orgLee(Q, 'p');
    r.key = PATH + '#falladas'; r.titulo = 'Repaso de las falladas · ' + getTitulo(); r.tipo = 'practica'; r.slot = 'rep'; r.anchor = pres;
    report(r);
  });
}
A.push({
  test: /^quimica\/organica\/(examen|bloque|final)-[\w-]+\.html$/,
  init: function () {
    if (typeof QS === 'undefined') return;
    var titulo = txt($('header h1')) || document.title;
    orgExamen(function () { return QS; }, function () { return titulo; });
  }
});
A.push({
  test: /^quimica\/organica\/mezclas\.html$/,
  init: function () {
    orgExamen(function () { return typeof QS !== 'undefined' ? QS : null; }, function () { return txt($('#mxtitle')) || 'Examen de mezclas a tu medida'; });
  }
});
A.push({
  test: /^quimica\/organica\/practica\.html$/,
  init: function () {
    if (!window.ORG || !ORG.quiz) return;
    var orig = ORG.quiz, lf = null, tanda = 0;
    function formula(name) {
      if (!lf) lf = {};
      [window.BANCO || {}, window.MEZ || {}].forEach(function (B) { Object.keys(B).forEach(function (f) { (B[f] || []).forEach(function (it) { if (it.lf && !lf[it.n]) lf[it.n] = it.lf; }); }); });
      return lf[name] || '';
    }
    ORG.quiz = function (list, Q, onScore) {
      close(); tanda++;
      var mia = tanda, tit = window.PRACT_TIT || 'Práctica libre';
      var envuelto = function (ok, hechos, n) {
        if (onScore) onScore.apply(this, arguments);
        safe(function () {
          if (mia !== tanda || !hechos) return;
          var ej = [], bien = 0;
          Q.forEach(function (q, i) {
            var c = document.getElementById('q' + i), fb = document.getElementById('f' + i);
            if (!c || !(c.classList.contains('ok') || c.classList.contains('no') || (fb && fb.textContent.trim()))) return;
            var b = c.classList.contains('ok'); if (b) bien++;
            var qq = q.t === 'n' && !q.lf ? Object.assign({}, q, { lf: formula(q.n) }) : q;
            ej.push([orgEnun(qq), orgResp(q, i, list), orgCorr(qq), b ? 1 : 0]);
          });
          if (!ej.length) return;
          report({ key: PATH, titulo: tit + ' · tanda de ' + n, tipo: 'practica', nota: bien / ej.length * 10, ok: bien, total: ej.length, ej: ej, anchor: document.getElementById('psc') });
        })();
      };
      return orig.call(this, list, Q, envuelto);
    };
  }
});

/* --- 6. Ortografía (20 exámenes en una página) --- */
A.push({
  test: /^lengua\/ortografia\/index\.html$/,
  init: function () {
    var app = $('#app'); if (!app) return;
    var foto = null, hecho = false;
    document.addEventListener('click', safe(function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b || !/Ver mi resultado/.test(b.textContent)) return;
      foto = $$('li.err', app).map(function (li) {
        return { n: txt($('.err-n', li)).replace('#', ''), w: txt($('.pair s', li)), r: txt($('.pair b', li)), m: li.classList.contains('found') ? 1 : li.classList.contains('missed') ? 0 : null };
      });
    }), true);
    watch(app, { childList: true }, function () {
      var k = $('.exam-head .kicker', app), m = k && txt(k).match(/Examen (\d+)/), h1 = txt($('.exam-head h1', app));
      var key = m ? 'lengua/ortografia/index.html#' + m[1] : null;
      setKey(key, m ? 'Examen ' + m[1] + ' · ' + h1 : '');
      var res = $('section.result', app);
      if (!res) { close(); hecho = false; return; }
      if (hecho || !foto || !m) return;
      var bl = txt($('.big-line b', res)).match(/(\d+)\s*de\s*(\d+)/); if (!bl) return;
      var ok = +bl[1], tot = +bl[2];
      var ej = foto.map(function (x) { return ['Falta ' + x.n + ': «' + x.w + '»', x.m === 1 ? 'Lo encontré' : x.m === 0 ? 'No lo vi' : 'Sin marcar', x.r, x.m === 1 ? 1 : 0]; });
      report({ key: key, url: 'lengua/ortografia/index.html', titulo: 'Examen ' + m[1] + ' · ' + h1, nota: ok / tot * 10, ok: ok, total: tot, ej: ej, anchor: res });
      hecho = true; foto = null;
    });
  }
});

/* --- 7. Inglés · gramática: exámenes (assets/examen.js) y ejercicios de cada tema (assets/gram.js) --- */
A.push({
  test: /^ingles\/gramatica\/examen(-clase)?\.html$/,
  init: function () {
    var mode = /examen-clase/.test(PATH) ? 'clase' : 'custom', G = window.GRAM;
    if (!G) return;
    setKey(PATH, mode === 'clase' ? 'Examen de lo dado en clase' : 'Examen personalizable');
    watch(document.body, { childList: true, subtree: true }, function () {
      var xs = $('#xscore');
      if (!xs || !txt(xs)) { close(); return; }
      var run = JSON.parse(localStorage.getItem('gr-exrun-' + mode) || 'null'); if (!run || !run.done || !run.qs) return;
      var ok = 0, ej = run.qs.map(function (r, k) {
        var it = G.data[r.t] && G.data[r.t][r.s] && G.data[r.t][r.s][r.i]; if (!it) return null;
        var a = run.ans[k] || '', c = G.check(it, a), b = c.r === 'ok' || (run.ov || []).indexOf(k) >= 0; if (b) ok++;
        var full = function (x) { return x.charAt(0) === '=' ? x.slice(1) : (it.s ? it.s + ' ' : '') + x; };
        var shown = a.trim() ? (it.s && a.trim().toLowerCase().indexOf(it.s.toLowerCase()) !== 0 ? it.s + ' ' + a.trim() : a.trim()) : '';
        return [it.q.replace(/[\[\]]/g, '') + (it.s ? ' → ' + it.s + '…' : ''), shown, full(it.a[0]), b ? 1 : 0];
      }).filter(Boolean);
      var N = run.qs.length;
      report({ uid: 'gr-' + mode + '-' + run.t0, key: PATH, titulo: mode === 'clase' ? 'Examen de lo dado en clase' : 'Examen personalizable', nota: ok / N * 10, ok: ok, total: N, ej: ej,
        dur: run.tf ? (run.tf - run.t0) / 1000 : null, anchor: xs });
    });
  }
});
A.push({
  test: /^ingles\/gramatica\/(?!index|examen)[\w-]+\.html$/,
  init: function () {
    var G = window.GRAM, id = PATH.split('/').pop().replace('.html', ''); if (!G || !G.data[id]) return;
    var vistos = {}, NOM = { clase: 'Ejercicios de clase', extra: 'Ejercicios extra', evau: 'Ejercicios de PAU' };
    var tema = (txt($('.thead h1')) || id).replace(/^[^\wÁÉÍÓÚáéíóúÑñ]+/, '');
    function marca(sec, li) { var i = +String(li.id).replace(sec, ''); if (isNaN(i)) return; (vistos[sec] = vistos[sec] || {})[i] = 1; }
    function informa(sec) {
      var it = G.data[id][sec], ej = [], ok = 0;
      Object.keys(vistos[sec] || {}).map(Number).sort(function (a, b) { return a - b; }).forEach(function (i) {
        var li = document.getElementById(sec + i); if (!li || !(li.classList.contains('ok') || li.classList.contains('no'))) return;
        var q = it[i], b = li.classList.contains('ok'); if (b) ok++;
        var full = function (x) { return x.charAt(0) === '=' ? x.slice(1) : (q.s ? q.s + ' ' : '') + x; };
        ej.push([(i + 1) + '. ' + q.q.replace(/[\[\]]/g, '') + (q.s ? ' → ' + q.s + '…' : ''), (q.s ? q.s + ' ' : '') + $('input', li).value, full(q.a[0]), b ? 1 : 0]);
      });
      if (!ej.length) return;
      report({ slot: sec, key: PATH + '#' + sec, url: PATH + '#' + sec, titulo: tema + ' · ' + NOM[sec], tipo: 'practica', nota: ok / ej.length * 10, ok: ok, total: ej.length, ej: ej });
    }
    tras(function (el) { return el.closest('[id^="host-"]') && el.tagName === 'BUTTON'; }, function (b) {
      var host = b.closest('[id^="host-"]'), sec = host.id.slice(5), a = b.getAttribute('data-a'), act = b.getAttribute('data-act');
      if (a === 'chk' || a === 'own') marca(sec, b.closest('li.q'));
      else if (act === 'all') $$('li.q', host).forEach(function (li) { if ($('input', li).value.trim()) marca(sec, li); });
      else if (act === 'reset') { if ($$('li.q input', host).every(function (x) { return !x.value; })) { vistos[sec] = {}; close(sec); } return; }
      else return;
      informa(sec);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      var host = e.target.closest('[id^="host-"]'); if (!host) return;
      var sec = host.id.slice(5), li = e.target.closest('li.q');
      setTimeout(safe(function () { marca(sec, li); informa(sec); }), 60);
    }, true);
  }
});

/* --- 8. Inglés · fonética: 71 exámenes PAU (evau.html#id) y práctica de clase --- */
A.push({
  test: /^ingles\/fonetica\/evau\.html$/,
  init: function () {
    function ex() { var id = (location.hash || '').slice(1); return (window.EVAU || []).filter(function (e) { return e.id === id; })[0] || null; }
    function clave() { var e = ex(); setKey(e ? PATH + '#' + e.id : null, e ? e.label : ''); }
    clave();
    window.addEventListener('hashchange', function () { close(); clave(); });
    tras(function (el) { return el.closest('#evau-app') && el.tagName === 'BUTTON' && /Corregir|Reiniciar/.test(el.textContent); }, function (b) {
      if (/Reiniciar/.test(b.textContent)) { close(); return; }
      var e = ex(), app = $('#evau-app'), res = $('.res-line', app); if (!e || !res) return;
      var m = txt(res).match(/Nota:\s*([\d.,]+)\s*\/\s*1/); if (!m) return;
      var sc = num(m[1]);
      var ej = $$('.evi', app).map(function (d) {
        var sel = $('.opt[aria-pressed="true"]', d), ws = $$('.w1', d), lns = $$('.ln', d);
        var r = sel ? txt(sel) : ws.map(function (w, i) { return w.value.trim() + (lns[i] && lns[i].value ? ' (línea ' + lns[i].value + ')' : ''); }).filter(function (s) { return s; }).join(', ');
        var ok = d.classList.contains('ok') ? 1 : ws.length ? $$('.w1.ok', d).length / ws.length : 0;
        var fb = $('.fb', d), c;
        if (sel) c = d.classList.contains('ok') ? r : txt($('b', fb));
        else c = txt(fb).replace(/^[\s\S]*?Palabras válidas en este texto:\s*/, '').replace(/^Válidas en este texto:\s*/, '');
        return [txt($('.evp', d)), r, c, ok];
      });
      report({ key: PATH + '#' + e.id, url: PATH + '#' + e.id, titulo: 'Fonética PAU · ' + e.label, nota: sc * 10, ok: r2(sc / 0.25), total: 4, ej: ej, anchor: res });
    });
  }
});
A.push({
  test: /^ingles\/fonetica\/practica\.html$/,
  init: function () {
    tras(function (el) { return el.closest('details.set') && el.tagName === 'BUTTON' && /Corregir|Reiniciar|Mezclar/.test(el.textContent); }, function (b) {
      var set = b.closest('details.set'), slot = set.id;
      if (!/Corregir/.test(b.textContent)) { close(slot); return; }
      var res = $('.res-line', set), m = txt(res).match(/(\d+)\s*\/\s*(\d+)/); if (!m || !+m[2]) return;
      var ej = $$('.items > .it', set).map(function (d) {
        var sel = $('.opt[aria-pressed="true"]', d), ins = $$('input', d);
        var p = txt($('.it-w', d)) || $$('.fw-s > *', d).map(txt).filter(Boolean).join(' · ') || $$('.ipa.big', d).map(txt).join(' · ');
        var r = sel ? txt(sel) : ins.map(function (i) { return i.value.trim(); }).filter(Boolean).join(', ');
        var c = $$('.fb', d).map(function (f) { var t = txt(f); return t.indexOf('→') >= 0 ? t.split('→').pop().trim() : t; }).filter(Boolean).join(' · ');
        var ok = d.classList.contains('ok') ? 1 : d.classList.contains('ko') ? 0 : ins.length ? $$('input.ok', d).length / ins.length : 0;
        return [cut(p, 120) || '—', r, c, ok];
      });
      report({ slot: slot, key: PATH + '#' + slot, url: PATH, titulo: 'Práctica de fonética · ' + txt($('.set-t', set)), tipo: 'practica', nota: +m[1] / +m[2] * 10, ok: +m[1], total: +m[2], ej: ej, anchor: res });
    });
  }
});

/* --- 9. Inglés · examen PAU completo (junio/julio 2026) --- */
A.push({
  test: /^ingles\/examenes\/[\w-]+-20\d\d\.html$/,
  init: function () {
    var id = PATH.split('/').pop().replace('.html', ''), mk = 'pau:' + id;
    var titulo = 'PAU ' + (txt($('.thead h1')) || id);
    setKey(PATH, titulo);
    function lee() {
      var st = JSON.parse(localStorage.getItem('ex-' + id) || '{}'); if (!st.done) return null;
      var th = $$('#resbox th.num').pop(); if (!th) return null;
      var m = txt(th).match(/([\d.,]+)\s*\/\s*(\d+)/); if (!m) return null;
      var x = num(m[1]), mx = +m[2];
      var PRE = { tf: 'I. Reading ', lex: 'II.A. Lexicon ', pho: 'II.B. Phonetics ', uoe: 'III. Use of English ' };
      var ej = $$('li.q[data-k]').map(function (li) {
        var k = li.getAttribute('data-k'), t = k.replace(/\d+$/, ''), n = +k.replace(/^\D+/, '') + 1;
        if (!txt($('.fb', li))) return null;
        var ok = li.classList.contains('ok'), no = li.classList.contains('no');
        if (t === 'uoe' && !ok && !no) return null;
        var p, r;
        if (t === 'tf') { var rb = $('input[type=radio]:checked', li); p = txt($('.qb > div', li)); var ev = $('textarea', li).value.trim(); r = (rb ? (rb.value === 'T' ? 'TRUE' : 'FALSE') : '(sin responder)') + (ev ? ' · Evidencia: ' + ev : ' · sin evidencia'); }
        else if (t === 'lex') { p = 'Sinónimo de ' + txt($('.ans b', li)).replace(/:$/, ''); r = $('input', li).value; }
        else if (t === 'pho') { p = txt($('.qb > div', li)); var pw = $('.pw', li), rr = $('input[type=radio]:checked', li); r = pw ? pw.value + ' (línea ' + $('.pl', li).value + ')' : rr ? rr.value : ''; }
        else { p = txt($('.orig', li)); r = txt($('.start', li)) + ' ' + $('input', li).value; }
        var mo = $('.model', li), c = mo ? txt(mo).replace(/^(Respuesta modelo|Respuesta|Sinónimo|Por ejemplo):\s*/, '') : (ok ? r : '');
        return [PRE[t] + n + ': ' + p, r, c, ok ? 1 : 0];
      });
      var g = num((st.wr && st.wr.grade) || '');
      ej.push(['IV. Writing (redacción)', cut(st.wr && st.wr.text || '', 300), 'Nota puesta por ti: ' + (isNaN(g) ? 'sin nota' : fmt(g) + ' de 3'), isNaN(g) ? null : g / 3]);
      var dur = st.timer && (st.timer.rem < 5400 || st.timer.end) ? 5400 - (st.timer.end ? Math.round((st.timer.end - Date.now()) / 1000) : st.timer.rem) : null;
      return { key: PATH, titulo: titulo, nota: x / mx * 10, notaTxt: fmt(x) + ' de ' + mx + (mx === 7 ? ' (sin la redacción)' : ' (con la redacción)'), ej: ej, dur: dur, anchor: $('#resbox') };
    }
    function envia(crear) {
      var r = lee(), u = meta(mk);
      if (!r) { if (u) meta(mk, null); close(); return; }
      if (!u) { if (!crear) return; u = 'pau-' + id + '-' + nuevoId(); meta(mk, u); }
      r.uid = u; if (!crear) r.noCrear = true; report(r);
    }
    setTimeout(safe(function () { var r = lee(); if (!r) { if (meta(mk)) meta(mk, null); return; } envia(!meta(mk)); }), 50);
    tras(function (el) { return el.hasAttribute('data-part') || el.hasAttribute('data-own'); }, function () { envia(true); });
    document.addEventListener('input', function (e) { if (e.target.id === 'wgrade') setTimeout(safe(function () { envia(false); }), 80); }, true);
  }
});

/* --- 10. Inglés · vocabulario (práctica) --- */
A.push({
  test: /^ingles\/vocabulario\/(en-es|es-en|definiciones)\.html$/,
  init: function () {
    var stage = $('#stage'); if (!stage) return;
    var items = {}, hecho = false, titulo = (txt($('.thead h1')) || '').replace(/^[^\wÁÉÍÓÚáéíóúÑñ]+/, '');
    watch(stage, { childList: true, subtree: true, characterData: true }, function () {
      var card = $('.qcard', stage);
      if (card) {
        var m = txt($('.sbar .sc', stage)).match(/(\d+)\s*\/\s*(\d+)/); if (!m) return;
        var pos = +m[1], nx = $('#next', stage);
        if (pos === 1 && !nx) { items = {}; hecho = false; close(); }
        if (nx) {
          var fb = $('#fb', stage), ok = !!$('.v.g', fb), mo = $('.model', fb), inp = $('#inp', stage);
          items[pos] = [txt($('.qbig', stage)), inp ? inp.value : '', mo ? txt(mo).replace(/^Respuesta:\s*/, '') : (inp ? inp.value : ''), ok ? 1 : 0];
        }
        return;
      }
      var big = $('p.big b', stage);
      if (!big) { close(); items = {}; hecho = false; return; }
      var r = txt(big).match(/(\d+)\s*de\s*(\d+)/); if (!r) return;
      var ej = Object.keys(items).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return items[k]; });
      if (hecho || !ej.length) return;
      report({ key: PATH, titulo: titulo + ' · ronda de ' + r[2], tipo: 'practica', nota: +r[1] / +r[2] * 10, ok: +r[1], total: +r[2], ej: ej, anchor: $('section.box', stage) });
      hecho = true;
    }, true);
  }
});

/* --- 11. Tecnología y Educación Física (test con modo práctica y modo examen; variable global S) --- */
A.push({
  test: /^(tecnologia|ef)\/index\.html$/,
  init: function () {
    var res = $('#results'); if (!res) return;
    watch(res, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true }, function () {
      if (res.classList.contains('hidden')) { close(); return; }
      if (typeof S === 'undefined' || !S || !S.items) return;
      var multi = typeof selOf === 'function' && typeof corr === 'function';
      var bien = 0, ej = S.items.map(function (x) {
        var q = x.q, sel = multi ? selOf(x) : (x.ans >= 0 ? [x.ans] : []), co = multi ? corr(q) : [q.c];
        var b = multi ? x.s === 'ok' : x.ans === q.c; if (b) bien++;
        return [strip(q.q), sel.length ? sel.map(function (o) { return strip(q.o[o]); }).join(' + ') : '(en blanco)', co.map(function (o) { return strip(q.o[o]); }).join(' + '), b ? 1 : 0];
      });
      var stats = $$('#rStats .stat'), nt = NaN;
      stats.forEach(function (s) { if (/nota/.test(txt(s))) nt = num(txt($('b', s))); });
      if (isNaN(nt)) nt = bien / ej.length * 10;
      var N = S.items.length, ex = !!S.exam;
      report({ uid: PATH + '#' + S.started, key: PATH + '#' + (ex ? 'examen' : 'practica'), url: PATH, titulo: (ex ? 'Examen' : 'Práctica') + ' · ' + N + ' preguntas', tipo: ex ? 'examen' : 'practica',
        nota: nt, ok: bien, total: N, ej: ej, dur: (Date.now() - S.started) / 1000, anchor: $('#rNota') });
    });
  }
});

/* --- 12. Lengua · práctica de formación de palabras (modo «Clasifica») --- */
A.push({
  test: /^lengua\/palabras\/practica\.html$/,
  init: function () {
    var box = $('#c-box'); if (!box) return;
    var items = {}, hecho = false;
    watch(box, { childList: true, subtree: true }, function () {
      var big = $('.big-score', box);
      if (big) {
        var m = txt(big).match(/(\d+)\s*\/\s*(\d+)/); if (!m || hecho) return;
        var ej = Object.keys(items).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return items[k]; });
        report({ key: PATH + '#clasifica', url: PATH + '#clasifica', titulo: 'Clasifica · ronda de ' + m[2] + ' palabras', tipo: 'practica', nota: +m[1] / +m[2] * 10, ok: +m[1], total: +m[2], ej: ej, anchor: big });
        hecho = true; return;
      }
      var pr = txt($('.prog span', box)).match(/Palabra (\d+) de (\d+)/); if (!pr) return;
      var i = +pr[1], fb = $('#c-fb .fb', box);
      if (i === 1 && !fb) { items = {}; hecho = false; close(); }
      if (fb) {
        var ok = fb.classList.contains('ok'), co = $('.opt.ok', box), mal = $('.opt.no', box);
        items[i] = [txt($('.bigword', box)), ok ? txt(co) : txt(mal), txt(co), ok ? 1 : 0];
      }
    }, true);
  }
});

/* --- índice principal: la media general en el botón «Mis notas» --- */
A.push({
  test: /^index\.html$/,
  init: function () {
    var b = document.getElementById('ej-misnotas'); if (!b) return;
    function pinta() {
      var d = load(), m = mediaGeneral(d.a), s = b.querySelector('.ej-media');
      if (!s) { s = document.createElement('span'); s.className = 'ej-media'; b.appendChild(s); }
      s.textContent = m === null ? (d.a.length ? ' · ' + d.a.length + ' intentos' : '') : ' · media ' + fmt(m);
    }
    pinta(); window.addEventListener('storage', safe(pinta)); window.addEventListener('pageshow', safe(pinta));
  },
  sinBarra: true
});

/* ===================================================================== arranque */
safe(function () {
  for (var i = 0; i < A.length; i++) {
    if (A[i].test.test(PATH)) {
      if (!A[i].sinBarra) UI.montar();
      safe(A[i].init)();
      break;
    }
  }
})();
})();
