/* Exámenes, mini prácticas y práctica libre de formulación orgánica.
   Necesita fparse.js (FP) y draw.js (drawMol).
   Comodidad (dic 2026): Enter pasa a la siguiente, autoguardado de lo escrito (orgDraft:<examen>), contador de respondidas y aviso
   de preguntas en blanco, cronómetro opcional, repetir solo las falladas (#rep), «Marcar como difícil» (orgDificiles),
   enlace a la familia al fallar, ampliar dibujos, chuleta en panel lateral (el intento pasa a ser de práctica). */
var ORG = (function () {
  var FAMT = {"alcanos":"Alcanos","alquenos":"Alquenos","alquinos":"Alquinos","eninos":"Eninos","ciclicos":"Hidrocarburos cíclicos","aromaticos":"Aromáticos","halogenados":"Derivados halogenados","alcoholes":"Alcoholes y fenoles","eteres":"Éteres","carbonilos":"Aldehídos y cetonas","acidos":"Ácidos carboxílicos y sus sales","esteres":"Ésteres","aminas":"Aminas","amidas":"Amidas","nitrilos":"Nitrilos","nitro":"Nitroderivados","poli":"Compuestos con varias funciones"};
  function $id(x) { return typeof x === 'string' ? document.getElementById(x) : x; }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function normName(s) {
    s = (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (c) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c); });
    s = s.replace(/[‐-―−]/g, '-').replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
    return s.replace(/\s+/g, '');
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function subs(t) { return esc(t).replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>'); }
  function numMap(q) { var o = {}; for (var k in q.num) o[k] = q.num[k]; return o; }
  function molSvg(q, show) { return '<div class="molbox" tabindex="0" role="button" aria-label="Ampliar el dibujo" title="Pulsa para ampliar">' + drawMol(q.L, show ? {hl: q.hl, num: numMap(q)} : {}) + '</div>'; }
  function prompt(q) {
    if (q.t === 'n') return '<div class="qp">Nombra:</div>' + molSvg(q, false);
    if (q.t === 'f') return '<div class="qp">Escribe la fórmula semidesarrollada de <b class="nm">' + esc(q.n) + '</b></div>';
    return '<div class="qp">¿Cuál es <b class="nm">' + esc(q.n) + '</b>? Elige el dibujo.</div>';
  }
  function input(q, i, pre) {
    if (q.t === 'c') {
      /* las cuatro opciones a la MISMA escala (la que hace caber la más ancha), en 2 columnas o en 1 si alguna es ancha;
         nunca por debajo de la letra mínima (--smin): si no cabe, se desliza dentro de la tarjeta */
      var sv = q._ord.map(function (k) { return drawMol(k === 0 ? q.L : q.ch[k - 1], {}); });
      var ws = sv.map(function (x) { return +((x.match(/ width="(\d+)"/) || [0, 300])[1]); });
      var mw = Math.max.apply(null, ws);
      var h = '<div class="chs' + (mw > 400 ? ' one' : '') + '" role="radiogroup" aria-label="Opciones de la pregunta ' + (i + 1) + '">';
      q._ord.forEach(function (k, j) {
        var st = 'width:calc(100% * ' + ws[j] + ' / ' + mw + ');max-width:' + ws[j] + 'px;min-width:calc(' + ws[j] + 'px * var(--smin,0))';
        h += '<label class="chopt"><input type="radio" name="' + pre + 'c' + i + '" value="' + k + '"><span class="chl">' + 'ABCD'[j] + '</span><span class="chv">' +
          sv[j].replace(/ style="[^"]*"/, ' style="' + st + '"') + '</span></label>';
      });
      return h + '</div>';
    }
    return '<input type="text" class="ans-in" id="' + pre + 'r' + i + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="Respuesta ' + (i + 1) + '" placeholder="' + (q.t === 'f' ? 'Ejemplo: CH3-CH(CH3)-CH2-CH3' : 'Escribe el nombre') + '">';
  }
  function given(q, i, root, pre) {
    pre = pre || '';
    if (q.t === 'c') { var r = root.querySelector('input[name="' + pre + 'c' + i + '"]:checked'); return r ? +r.value : null; }
    return root.querySelector('#' + pre + 'r' + i).value;
  }
  function judge(q, g) {
    if (q.t === 'c') return {ok: g === 0, msg: g === null ? 'No has elegido ninguno.' : ''};
    if (!g || !g.trim()) return {ok: false, msg: 'Respuesta vacía.'};
    if (q.t === 'n') {
      var x = normName(g);
      var ok = q.a.some(function (a) { return normName(a) === x; });
      return {ok: ok, msg: ok ? '' : hintName(q, g)};
    }
    var r = FP.check(g, q.g);
    return {ok: r.ok, msg: r.ok ? '' : (r.err || r.msg)};
  }
  function hintName(q, g) {
    var x = normName(g), c = normName(q.n);
    if (/^\d.*-\d?[a-z]*(eno|ino)$/.test(x) && /^[0-9,]+-/.test(x) && x.replace(/^[0-9,]+-/, '') === c.replace(/-[0-9,]+-/, '')) return 'Ojo: se usa la nomenclatura nueva (el localizador va justo delante de -eno/-ino).';
    return '';
  }
  /* enlace a lo que hay que repasar */
  function famLink(q) {
    var h = '';
    if (q.k && FAMT[q.k]) h += '<a href="familia-' + q.k + '.html">' + esc(FAMT[q.k]) + '</a>';
    if (q.mx) h += (h ? ' · ' : '') + '<a href="prioridad.html">la tabla de prioridad</a>';
    h += (h ? ' · ' : '') + '<a href="metodo.html#' + (q.t === 'n' ? 'nombrar' : 'formular') + '">el método (' + (q.t === 'n' ? 'nombrar' : 'formular') + ')</a>';
    return '<p class="xlink">Repasa: ' + h + '</p>';
  }
  function solution(q) {
    var h = '';
    if (q.t === 'n') {
      h += 'Respuesta correcta: <b class="good">' + esc(q.n) + '</b>';
      // otras formas válidas (no se enseñan las «-2-il», que no se dan en clase, aunque se acepten)
      var alt = q.a.filter(function (a) { return a !== q.n && !/-\d+-il|íno|alil|bencil|(di|tri|tetra)-?(sec|terc)-|(bis|tris|tetrakis)\(/.test(a); }).slice(0, 6);
      if (alt.length) h += '<br><span class="alt">También vale: ' + alt.map(esc).join(' · ') + '</span>';
    } else if (q.t === 'f') {
      h += 'Solución: <span class="f good">' + subs(q.lf) + '</span>';
    }
    h += molSvg(q, true);
    if (q.w && q.w.length) h += '<ul class="why">' + q.w.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    return h + famLink(q);
  }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---------- compuestos marcados como difíciles (localStorage orgDificiles) */
  var HKEY = 'orgDificiles', REG = {};
  function hkey(q) { return q.t + '|' + q.n; }
  function hardList() { return store(HKEY) || []; }
  function isHard(k) { return hardList().some(function (x) { return x.k === k; }); }
  function hardBtn(q) {
    var k = hkey(q); REG[k] = q; var on = isHard(k);
    return '<button type="button" class="ghost mini hard' + (on ? ' on' : '') + '" data-h="' + esc(k).replace(/"/g, '&quot;') + '" aria-pressed="' + on + '">' + (on ? '★ Marcado como difícil' : '☆ Marcar como difícil') + '</button>';
  }
  function setHard(k, on) {
    var l = hardList().filter(function (x) { return x.k !== k; });
    if (on && REG[k]) { var q = {}; for (var p in REG[k]) if (p.charAt(0) !== '_') q[p] = REG[k][p]; l.push({k: k, q: q, t: Date.now(), p: location.pathname.split('/').pop()}); }
    store(HKEY, l.length ? l : null);
    document.querySelectorAll('button.hard').forEach(function (b) {
      if (b.getAttribute('data-h') !== k) return;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '★ Marcado como difícil' : '☆ Marcar como difícil';
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button.hard'); if (!b) return;
    setHard(b.getAttribute('data-h'), !b.classList.contains('on'));
  });

  /* ---------- ampliar un dibujo */
  function zoom(box) {
    var last = document.activeElement, ov = document.createElement('div');
    ov.className = 'zoomov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Dibujo ampliado');
    ov.innerHTML = '<div class="zoomin">' + box.innerHTML + '</div><button type="button" class="main zx">Cerrar (Esc)</button>';
    document.body.appendChild(ov);
    var close = function () { ov.remove(); document.removeEventListener('keydown', kd, true); if (last && last.focus) last.focus(); };
    var kd = function (e) { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', kd, true);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('.zx')) close(); });
    ov.querySelector('.zx').focus();
  }
  document.addEventListener('click', function (e) {
    var m = e.target.closest && e.target.closest('.molbox[tabindex]');
    if (m && !e.target.closest('a,button,input')) zoom(m);
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.molbox[tabindex]')) { e.preventDefault(); zoom(e.target); }
  });

  /* ---------- barra de símbolos: escribe en la última casilla de respuesta usada */
  var lastInput = null;
  document.addEventListener('focusin', function (e) { if (e.target.classList && e.target.classList.contains('ans-in')) lastInput = e.target; });
  function toolbar(root) {
    root.querySelectorAll('button.sym').forEach(function (b) {
      if (b._tb) return; b._tb = 1;
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        var inp = lastInput; if (!inp || inp.readOnly || !inp.isConnected) return;
        var s = inp.selectionStart == null ? inp.value.length : inp.selectionStart, e2 = inp.selectionEnd == null ? s : inp.selectionEnd;
        inp.value = inp.value.slice(0, s) + b.dataset.c + inp.value.slice(e2);
        inp.focus(); var p = s + b.dataset.c.length; inp.setSelectionRange(p, p);
        inp.dispatchEvent(new Event('input', {bubbles: true}));
      });
    });
  }

  function cards(list, QS, quiz, pre) {
    pre = pre || '';
    var h = '';
    QS.forEach(function (q, i) {
      if (q.t === 'c' && !q._ord) q._ord = shuffle([0, 1, 2, 3].slice(0, 1 + q.ch.length), rng(i * 7 + q.n.length));
      h += '<li class="qcard" id="' + pre + 'q' + i + '"><div class="qn">' + (i + 1) + '</div><div class="qb">' + prompt(q) + input(q, i, pre) +
        (quiz ? '<div class="prow2"><button type="button" class="chk" data-i="' + i + '">Comprobar</button><button type="button" class="rvr" data-i="' + i + '">Ver solución</button></div>' : '') +
        '<div class="qf" id="' + pre + 'f' + i + '" aria-live="polite"></div></div></li>';
    });
    list.innerHTML = h;
  }

  /* ---------- cronómetro (opcional; preferencia recordada en orgCfg:crono) */
  var T0 = Date.now(), tStop = null, tInt = null;
  function crono() { return !!store('orgCfg:crono'); }
  function fmtT(s) { s = Math.round(s); return Math.floor(s / 60) + ' min ' + ('0' + s % 60).slice(-2) + ' s'; }
  function clockTick() {
    var c = $id('xclock'); if (!c) return;
    var s = Math.round(((tStop || Date.now()) - T0) / 1000);
    c.textContent = Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  function clockUI() {
    var b = $id('xtimer'), c = $id('xclock'); if (!b || !c) return;
    var on = crono(); b.setAttribute('aria-pressed', on); b.classList.toggle('on', on); c.hidden = !on;
    clearInterval(tInt); if (on) { clockTick(); tInt = setInterval(clockTick, 1000); }
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#xtimer')) { store('orgCfg:crono', crono() ? null : 1); clockUI(); }
  });

  /* ---------- chuleta en un panel lateral: si se abre durante un examen, el intento pasa a ser de práctica */
  var exState = null;
  function chuleta() {
    var p = $id('chpanel');
    if (!p) {
      p = document.createElement('aside'); p.id = 'chpanel'; p.className = 'chpanel'; p.setAttribute('aria-label', 'Chuleta');
      p.innerHTML = '<div class="chh"><b>Chuleta</b><span class="chw">Con la chuleta abierta este intento no cuenta como examen: se guarda como práctica.</span>' +
        '<button type="button" class="ghost mini chx">Cerrar</button></div><iframe src="chuleta.html" title="Chuleta"></iframe>';
      document.body.appendChild(p);
      p.querySelector('.chx').addEventListener('click', function () { p.hidden = true; var b = $id('xchul'); if (b) b.focus(); });
    }
    p.hidden = false;
    if (exState && !exState.corrected()) {
      document.body.setAttribute('data-chuleta', '1');
      var n = $id('xchn'); if (n) n.hidden = false;
    }
    p.querySelector('.chx').focus({preventScroll: true});
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#xchul')) chuleta(); });
  document.addEventListener('keydown', function (e) { var p = $id('chpanel'); if (e.key === 'Escape' && p && !p.hidden && !document.querySelector('.zoomov')) p.hidden = true; });

  /* ---------- examen: se corrige todo al final
     o: {pre, list, check, reset, result, key (nota en orgEx:<key>, borrador en orgDraft:<key>; null = no se guarda),
         draft (false = sin autoguardado), draftExtra() (datos extra del borrador), rep (false = sin «repetir falladas»), onDone} */
  function exam(QS, o) {
    o = o || {};
    var pre = o.pre || '';
    var key = 'key' in o ? o.key : (typeof EXFN !== 'undefined' ? EXFN : null);
    var list = $id(o.list || 'qs'), chk = $id(o.check || 'check'), rst = o.reset === null ? null : $id(o.reset || 'reset'), res = $id(o.result || 'result');
    var main = !pre, dkey = (o.draft === false || !key) ? null : 'orgDraft:' + key;
    cards(list, QS, false, pre);
    toolbar(document);
    var corrected = false, auto = [], givens = [], msgs = [], forced = {}, tUsed = null;
    if (main) { var xb0 = $id('xbar'); if (xb0) xb0.classList.remove('done'); exState = {corrected: function () { return corrected; }}; T0 = Date.now(); tStop = null; clockUI(); document.body.removeAttribute('data-chuleta'); var n0 = $id('xchn'); if (n0) n0.hidden = true; }
    function shown(i) { var q = QS[i], g = givens[i]; if (q.t === 'c') return g === null ? '(sin elegir)' : 'dibujo ' + 'ABCD'[q._ord.indexOf(g)]; return g && g.trim() ? esc(g) : '(vacía)'; }
    function tag(q) { return '<span class="chip">' + esc(q.fl) + '</span> <span class="nom">' + (q.t === 'n' ? 'Nombra' : 'Formula') + '</span>'; }
    function answered(i) { var g = given(QS[i], i, list, pre); return QS[i].t === 'c' ? g !== null : !!(g && g.trim()); }
    function blanks() { var b = []; QS.forEach(function (q, i) { if (!answered(i)) b.push(i); }); return b; }
    function count() {
      if (!main) return;
      var c = $id('xcount'); if (!c) return;
      var n = QS.length - blanks().length; c.textContent = n + ' de ' + QS.length + ' respondidas'; c.classList.toggle('all', n === QS.length);
    }
    /* autoguardado de lo escrito (no crea intentos: solo se guarda al corregir) */
    function draftSave() {
      if (!dkey || corrected) return;
      var d = {t: Date.now(), n: QS.length, v: {}, c: {}};
      QS.forEach(function (q, i) { var g = given(q, i, list, pre); if (q.t === 'c') { if (g !== null) d.c[i] = g; } else if (g) d.v[i] = g; });
      if (o.draftExtra) d.x = o.draftExtra();
      if (!Object.keys(d.v).length && !Object.keys(d.c).length) store(dkey, null); else store(dkey, d);
    }
    function draftBanner(d) {
      var b = $id('xdraft');
      if (!b) { b = document.createElement('div'); b.id = 'xdraft'; b.className = 'xdraft'; b.setAttribute('role', 'status'); list.parentNode.insertBefore(b, list); }
      var dt = new Date(d.t);
      b.innerHTML = '<span>Hemos recuperado lo que escribiste y no corregiste (' + dt.toLocaleDateString('es-ES') + ', ' + dt.toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'}) + ').</span>' +
        '<button type="button" class="ghost mini" id="xdraftx">Empezar de nuevo</button>';
      b.hidden = false;
      $id('xdraftx').onclick = function () { store(dkey, null); b.hidden = true; reset(true); };
    }
    function draftLoad() {
      var b = $id('xdraft'); if (b) b.hidden = true;
      if (!dkey) return;
      var d = store(dkey); if (!d || d.n !== QS.length) return;
      var any = false;
      Object.keys(d.v || {}).forEach(function (i) { var el = list.querySelector('#' + pre + 'r' + i); if (el) { el.value = d.v[i]; any = true; } });
      Object.keys(d.c || {}).forEach(function (i) { var el = list.querySelector('input[name="' + pre + 'c' + i + '"][value="' + d.c[i] + '"]'); if (el) { el.checked = true; any = true; } });
      if (any) draftBanner(d);
    }
    list.oninput = list.onchange = function () { count(); draftSave(); var w = $id(pre + 'xwarn'); if (w && !w.hidden) warnUpd(); };
    /* Enter: a la pregunta siguiente (en la última, al botón de corregir) */
    list.onkeydown = function (e) {
      if (e.key !== 'Enter' || corrected) return;
      var t = e.target; if (!(t.classList.contains('ans-in') || t.type === 'radio')) return;
      e.preventDefault();
      var li = t.closest('li.qcard'), nx = li && li.nextElementSibling;
      while (nx && !nx.querySelector('input:not([disabled])')) nx = nx.nextElementSibling;
      if (!nx) { chk.focus(); return; }
      var inp = nx.querySelector('input.ans-in') || nx.querySelector('input[type=radio]:checked') || nx.querySelector('input[type=radio]');
      inp.focus(); if (inp.scrollIntoView) inp.scrollIntoView({block: 'center', behavior: 'smooth'});
    };
    function paint(i) {
      var q = QS[i], card = $id(pre + 'q' + i), fb = $id(pre + 'f' + i);
      card.classList.remove('ok', 'no'); card.classList.add(auto[i] || forced[i] ? 'ok' : 'no');
      if (auto[i]) { fb.innerHTML = '<div class="fbok"><b>Correcto.</b> ' + tag(q) + ' ' + hardBtn(q) + '</div>'; return; }
      if (forced[i]) {
        fb.innerHTML = '<div class="fbok"><b>Contada como buena.</b> Tu respuesta: <span class="f">' + shown(i) + '</span><br>' + tag(q) +
          ' <button type="button" class="ghost mini unforce" data-i="' + i + '">Quitar</button> ' + hardBtn(q) + '</div>'; return;
      }
      fb.innerHTML = '<div class="fbno"><b>Fallo.</b> Tu respuesta: <span class="f">' + shown(i) + '</span>' + (msgs[i] ? '<br><span class="emsg">' + esc(msgs[i]) + '</span>' : '') + '<br>' +
        solution(q) + tag(q) + ' <button type="button" class="ghost mini force" data-i="' + i + '" title="Úsalo si tu respuesta es correcta pero el corrector no la ha reconocido">Cuenta como buena</button> ' + hardBtn(q) + '</div>';
    }
    function fails() { var f = []; QS.forEach(function (q, i) { if (!(auto[i] || forced[i])) f.push(i); }); return f; }
    function result() {
      var goods = [], fl = fails();
      QS.forEach(function (q, i) { if (auto[i] || forced[i]) goods.push(i + 1); });
      var ok = goods.length, N = QS.length, nf = Object.keys(forced).filter(function (k) { return forced[k]; }).length;
      var h = '<h2>' + (main ? 'Resultado' : 'Resultado del repaso') + '</h2><p class="big"><b>' + ok + '</b> de ' + N + ' (' + Math.round(100 * ok / N) + ' %)</p>';
      if (nf) h += '<p class="info">Incluye ' + nf + ' respuesta' + (nf > 1 ? 's' : '') + ' que has marcado tú como buena' + (nf > 1 ? 's' : '') + '.</p>';
      if (main && tUsed !== null && crono()) h += '<p class="info">Tiempo: <b>' + fmtT(tUsed) + '</b></p>';
      if (main && document.body.getAttribute('data-chuleta')) h += '<p class="info">Has abierto la chuleta: este intento no cambia la nota del examen y en «Mis notas» se guarda como práctica.</p>';
      h += '<div class="two"><div class="card"><span class="k">Aciertos (' + goods.length + ')</span><p>' + (goods.join(', ') || 'Ninguno') + '</p></div>';
      h += '<div class="card"><span class="k">Fallos (' + fl.length + ')</span><p>' + (fl.length ? fl.map(function (i) { return '<a href="#' + pre + 'q' + i + '">' + (i + 1) + '</a>'; }).join(', ') : 'Ninguno: examen perfecto.') + '</p></div></div>';
      if (fl.length) {
        h += '<h3>Repasa estos casos</h3><div class="tw"><table><tr><th>Nº</th><th>Enunciado</th><th>Tu respuesta</th><th>Respuesta correcta</th></tr>';
        fl.forEach(function (i) {
          var q = QS[i];
          h += '<tr><td>' + (i + 1) + '</td><td>' + (q.t === 'n' ? 'Nombra (dibujo)' : esc(q.n)) + '</td><td class="f">' + shown(i) + '</td><td class="f good">' + (q.t === 'n' ? esc(q.n) : q.t === 'f' ? subs(q.lf) : 'el dibujo ' + 'ABCD'[q._ord.indexOf(0)]) + '</td></tr>';
        });
        h += '</table></div>';
        if (o.rep !== false && $id('rep')) h += '<div class="actions"><button type="button" class="main xretry">Repetir solo las falladas (' + fl.length + ')</button></div>';
      }
      res.innerHTML = h; res.hidden = false;
      var rb = res.querySelector('.xretry'); if (rb) rb.onclick = retry;
      if (main) save(Math.round(100 * ok / N));
      if (o.onDone) o.onDone(ok, N);
    }
    function retry() {
      var sec = $id('rep'), fl = fails(); if (!sec || !fl.length) return;
      var Q2 = fl.map(function (i) { var q = {}; for (var k in QS[i]) if (k !== '_ord') q[k] = QS[i][k]; return q; });
      var pr = $id('presult'); if (pr) pr.hidden = true;
      sec.hidden = false;
      api.repQS = Q2;
      exam(Q2, {pre: 'p', list: 'pqs', check: 'pcheck', reset: null, result: 'presult', key: null, draft: false});
      sec.scrollIntoView({behavior: 'smooth', block: 'start'});
      var f = sec.querySelector('input.ans-in, input[type=radio]'); if (f) setTimeout(function () { f.focus({preventScroll: true}); }, 400);
    }
    /* nota guardada en el navegador (se ve en las tarjetas de los exámenes) */
    var savedNow = null;
    function save(pct) {
      if (!key || document.body.getAttribute('data-chuleta')) return;
      try {
        var k = 'orgEx:' + key, r = JSON.parse(localStorage.getItem(k) || 'null') || {b: 0, n: 0};
        if (savedNow === null) { savedNow = r.b; r.n = (r.n || 0) + 1; }
        r.l = pct; r.b = Math.max(savedNow, pct); r.t = Date.now();
        localStorage.setItem(k, JSON.stringify(r));
        var s = document.querySelector('.xhero .xs');
        if (s) s.innerHTML = '<span class="l">Última: ' + r.l + ' %</span><span class="b' + (r.b < 50 ? ' lo' : '') + '">Mejor: ' + r.b + ' %</span>' + (r.n > 1 ? '<span class="l">' + r.n + ' veces</span>' : '');
      } catch (e) {}
    }
    /* aviso de preguntas en blanco antes de corregir */
    function warnUpd() {
      var w = $id(pre + 'xwarn'), b = blanks();
      if (!b.length) { w.hidden = true; return; }
      w.innerHTML = '<span>Te ' + (b.length > 1 ? 'quedan <b>' + b.length + ' preguntas</b>' : 'queda <b>1 pregunta</b>') + ' en blanco (' + b.map(function (i) { return '<a href="#' + pre + 'q' + i + '">' + (i + 1) + '</a>'; }).join(', ') +
        '). Si corriges ahora, cuentan como fallo.</span><button type="button" class="main mini xgo">Corregir igualmente</button><button type="button" class="ghost mini xfirst">Ir a la primera en blanco</button>';
      w.hidden = false;
      w.querySelector('.xgo').onclick = correct;
      w.querySelector('.xfirst').onclick = function () { var li = $id(pre + 'q' + b[0]); var inp = li.querySelector('input'); li.scrollIntoView({block: 'center', behavior: 'smooth'}); if (inp) inp.focus({preventScroll: true}); };
    }
    function correct() {
      if (corrected) return; corrected = true; forced = {};
      var w = $id(pre + 'xwarn'); if (w) w.hidden = true;
      if (main) { tStop = Date.now(); tUsed = (tStop - T0) / 1000; clockTick(); clearInterval(tInt); }
      QS.forEach(function (q, i) {
        givens[i] = given(q, i, list, pre);
        var r = judge(q, givens[i]); auto[i] = r.ok; msgs[i] = r.msg;
        var inp = $id(pre + 'r' + i); if (inp) inp.readOnly = true;
        list.querySelectorAll('input[name="' + pre + 'c' + i + '"]').forEach(function (x) { x.disabled = true; });
        paint(i);
      });
      if (dkey) store(dkey, null);
      var db = $id('xdraft'); if (db && main) db.hidden = true;
      var xb = $id('xbar'); if (xb && main) xb.classList.add('done');
      result();
      chk.disabled = true;
      res.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
    chk.disabled = false;
    chk.onclick = function () {
      if (corrected) return;
      if (blanks().length) {
        var w = $id(pre + 'xwarn');
        if (!w) { w = document.createElement('div'); w.id = pre + 'xwarn'; w.className = 'xwarn'; w.setAttribute('role', 'alert'); w.hidden = true; chk.parentNode.insertAdjacentElement('afterend', w); }
        if (w.hidden) { warnUpd(); return; }   // segundo clic con el aviso a la vista: se corrige
      }
      correct();
    };
    list.onclick = function (e) {
      var b = e.target.closest('button[data-i]'); if (!b || !corrected) return;
      var i = +b.dataset.i;
      if (b.classList.contains('force')) forced[i] = true; else if (b.classList.contains('unforce')) delete forced[i]; else return;
      paint(i); result();
    };
    function reset(keep) {
      corrected = false; forced = {}; auto = []; givens = []; savedNow = null;
      cards(list, QS, false, pre);
      res.hidden = true; chk.disabled = false;
      var w = $id(pre + 'xwarn'); if (w) w.hidden = true;
      if (main) {
        var sec = $id('rep'); if (sec) { sec.hidden = true; var pr = $id('presult'); if (pr) pr.hidden = true; }
        document.body.removeAttribute('data-chuleta'); var n0 = $id('xchn'); if (n0) n0.hidden = true;
        T0 = Date.now(); tStop = null; clockUI();
        var xb = $id('xbar'); if (xb) xb.classList.remove('done');
        if (dkey) store(dkey, null);
        var db = $id('xdraft'); if (db) db.hidden = true;
      }
      count();
      if (!keep) window.scrollTo({top: 0, behavior: 'smooth'});
    }
    if (rst) rst.onclick = function () { reset(false); };
    draftLoad();
    count();
    return {reset: reset, corrected: function () { return corrected; }};
  }

  /* ---------- práctica: cada pregunta se comprueba sola */
  function quiz(list, QS, onScore) {
    cards(list, QS, true);
    toolbar(list.closest('.quizbox') || document);
    var state = {};
    function score() {
      var ok = 0, done = 0;
      for (var k in state) { done++; if (state[k]) ok++; }
      if (onScore) onScore(ok, done, QS.length);
    }
    list.onclick = function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      var i = +b.dataset.i, q = QS[i], fb = list.querySelector('#f' + i), card = list.querySelector('#q' + i);
      if (b.classList.contains('chk')) {
        var g = given(q, i, list), r = judge(q, g);
        card.classList.remove('ok', 'no'); card.classList.add(r.ok ? 'ok' : 'no');
        if (!(i in state)) state[i] = r.ok;
        fb.innerHTML = r.ok ? '<div class="fbok"><b>¡Correcto!</b>' + (q.t === 'n' && normName(g) !== normName(q.n) ? ' (El nombre que se enseña es <b>' + esc(q.n) + '</b>.)' : '') + ' ' + hardBtn(q) + '</div>' :
          '<div class="fbno"><b>Fallo.</b> ' + (r.msg ? '<span class="emsg">' + esc(r.msg) + '</span><br>' : '') + solution(q) +
          '<button type="button" class="ghost mini force" data-i="' + i + '">Cuenta como buena</button> ' + hardBtn(q) + '</div>';
        score();
      } else if (b.classList.contains('rvr')) {
        if (!(i in state)) state[i] = false;
        fb.innerHTML = '<div class="sw">' + solution(q) + hardBtn(q) + '</div>';
        score();
      } else if (b.classList.contains('force')) {
        state[i] = true; card.classList.remove('no'); card.classList.add('ok');
        fb.innerHTML = '<div class="fbok"><b>Contada como buena.</b> <button type="button" class="ghost mini unforce" data-i="' + i + '">Quitar</button></div>';
        score();
      } else if (b.classList.contains('unforce')) {
        state[i] = false; card.classList.remove('ok'); card.classList.add('no');
        fb.innerHTML = '<div class="fbno">' + solution(q) + '<button type="button" class="ghost mini force" data-i="' + i + '">Cuenta como buena</button></div>';
        score();
      }
    };
    list.onkeydown = function (e) {
      if (e.key !== 'Enter' || !e.target.classList.contains('ans-in')) return;
      e.preventDefault();
      var i = +e.target.id.slice(1);
      list.querySelector('button.chk[data-i="' + i + '"]').click();
    };
  }

  /* ---------- ejemplos resueltos que se destapan paso a paso */
  function examples() {
    document.querySelectorAll('.wex').forEach(function (ex) {
      var data = JSON.parse(ex.querySelector('script[type="application/json"]').textContent);
      var steps = ex.querySelectorAll('.wstep'), k = 0, btn = ex.querySelector('button.next'), all = ex.querySelector('button.all');
      var pic = ex.querySelector('.wpic');
      function show() {
        steps.forEach(function (s, j) { s.hidden = j >= k; });
        var o = k > 0 ? data.steps[k - 1] : {};
        if (pic && data.L) pic.innerHTML = drawMol(data.L, o);
        btn.hidden = k >= steps.length; all.hidden = k >= steps.length;
      }
      btn.addEventListener('click', function () { k++; show(); });
      all.addEventListener('click', function () { k = steps.length; show(); });
      show();
    });
  }
  /* ajustes recordados de una página (orgCfg:<nombre>) */
  function cfg(name, v) { return store('orgCfg:' + name, v); }
  var api = {exam: exam, quiz: quiz, input: input, examples: examples, normName: normName, shuffle: shuffle, rng: rng, esc: esc, store: store, cfg: cfg,
             hard: hardList, setHard: setHard, FAMT: FAMT, repQS: null};
  return api;
})();
