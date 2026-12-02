/* Exámenes, mini prácticas y práctica libre de formulación orgánica.
   Necesita fparse.js (FP) y draw.js (drawMol). */
var ORG = (function () {
  function normName(s) {
    s = (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (c) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c); });
    s = s.replace(/[‐-―−]/g, '-').replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
    return s.replace(/\s+/g, '');
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function subs(t) { return esc(t).replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>'); }
  function numMap(q) { var o = {}; for (var k in q.num) o[k] = q.num[k]; return o; }
  function molSvg(q, show) { return '<div class="molbox">' + drawMol(q.L, show ? {hl: q.hl, num: numMap(q)} : {}) + '</div>'; }
  function prompt(q) {
    if (q.t === 'n') return '<div class="qp">Nombra:</div>' + molSvg(q, false);
    if (q.t === 'f') return '<div class="qp">Escribe la fórmula semidesarrollada de <b class="nm">' + esc(q.n) + '</b></div>';
    return '<div class="qp">¿Cuál es <b class="nm">' + esc(q.n) + '</b>? Elige el dibujo.</div>';
  }
  function input(q, i) {
    if (q.t === 'c') {
      var h = '<div class="chs" role="radiogroup">';
      q._ord.forEach(function (k, j) {
        var L = k === 0 ? q.L : q.ch[k - 1];
        h += '<label class="chopt"><input type="radio" name="c' + i + '" value="' + k + '"><span class="chl">' + 'ABCD'[j] + '</span>' + drawMol(L, {}) + '</label>';
      });
      return h + '</div>';
    }
    return '<input type="text" class="ans-in" id="r' + i + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Respuesta ' + (i + 1) + '" placeholder="' + (q.t === 'f' ? 'Ejemplo: CH3-CH(CH3)-CH2-CH3' : 'Escribe el nombre') + '">';
  }
  function given(q, i, root) {
    if (q.t === 'c') { var r = root.querySelector('input[name="c' + i + '"]:checked'); return r ? +r.value : null; }
    return root.querySelector('#r' + i).value;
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
    // pistas sencillas
    if (/^\d.*-\d?[a-z]*(eno|ino)$/.test(x) && /^[0-9,]+-/.test(x) && x.replace(/^[0-9,]+-/, '') === c.replace(/-[0-9,]+-/, '')) return 'Ojo: se usa la nomenclatura nueva (el localizador va justo delante de -eno/-ino).';
    var nC = (q.n.match(/(met|et|prop|but|pent|hex|hept|oct|non|dec|undec|dodec|tridec)(a?-|an|en|in|il)/) || [])[1];
    return '';
  }
  function solution(q, mine) {
    var h = '';
    if (q.t === 'n') {
      h += 'Respuesta correcta: <b class="good">' + esc(q.n) + '</b>';
      // otras formas válidas (no se enseñan las «-2-il», que no se dan en clase, aunque se acepten)
      var alt = q.a.filter(function (a) { return a !== q.n && !/-\d+-il|íno|alil|bencil/.test(a); }).slice(0, 6);
      if (alt.length) h += '<br><span class="alt">También vale: ' + alt.map(esc).join(' · ') + '</span>';
    } else if (q.t === 'f') {
      h += 'Solución: <span class="f good">' + subs(q.lf) + '</span>';
    }
    h += molSvg(q, true);
    if (q.w && q.w.length) h += '<ul class="why">' + q.w.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    return h;
  }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var lastInput = null;
  function toolbar(root) {
    root.querySelectorAll('button.sym').forEach(function (b) {
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        var inp = lastInput; if (!inp || inp.readOnly) return;
        var s = inp.selectionStart == null ? inp.value.length : inp.selectionStart, e2 = inp.selectionEnd == null ? s : inp.selectionEnd;
        inp.value = inp.value.slice(0, s) + b.dataset.c + inp.value.slice(e2);
        inp.focus(); var p = s + b.dataset.c.length; inp.setSelectionRange(p, p);
        inp.dispatchEvent(new Event('input'));
      });
    });
  }

  function cards(list, QS, quiz) {
    var h = '';
    QS.forEach(function (q, i) {
      if (q.t === 'c' && !q._ord) q._ord = shuffle([0, 1, 2, 3].slice(0, 1 + q.ch.length), rng(i * 7 + q.n.length));
      h += '<li class="qcard" id="q' + i + '"><div class="qn">' + (i + 1) + '</div><div class="qb">' + prompt(q) + input(q, i) +
        (quiz ? '<div class="prow2"><button type="button" class="chk" data-i="' + i + '">Comprobar</button><button type="button" class="rvr" data-i="' + i + '">Ver solución</button></div>' : '') +
        '<div class="qf" id="f' + i + '" aria-live="polite"></div></div></li>';
    });
    list.innerHTML = h;
    list.querySelectorAll('input.ans-in').forEach(function (inp) { inp.addEventListener('focus', function (e) { lastInput = e.target; }); });
  }

  /* ---------- examen: se corrige todo al final */
  function exam(QS) {
    var list = document.getElementById('qs');
    cards(list, QS, false);
    toolbar(document);
    var corrected = false, auto = [], givens = [], msgs = [], forced = {};
    function shown(i) { var q = QS[i], g = givens[i]; if (q.t === 'c') return g === null ? '(sin elegir)' : 'dibujo ' + 'ABCD'[q._ord.indexOf(g)]; return g && g.trim() ? esc(g) : '(vacía)'; }
    function tag(q) { return '<span class="chip">' + esc(q.fl) + '</span> <span class="nom">' + (q.t === 'n' ? 'Nombra' : 'Formula') + '</span>'; }
    function paint(i) {
      var q = QS[i], card = document.getElementById('q' + i), fb = document.getElementById('f' + i);
      card.classList.remove('ok', 'no'); card.classList.add(auto[i] || forced[i] ? 'ok' : 'no');
      if (auto[i]) { fb.innerHTML = '<div class="fbok"><b>Correcto.</b> ' + tag(q) + '</div>'; return; }
      if (forced[i]) {
        fb.innerHTML = '<div class="fbok"><b>Contada como buena.</b> Tu respuesta: <span class="f">' + shown(i) + '</span><br>' + tag(q) +
          ' <button type="button" class="ghost mini unforce" data-i="' + i + '">Quitar</button></div>'; return;
      }
      fb.innerHTML = '<div class="fbno"><b>Fallo.</b> Tu respuesta: <span class="f">' + shown(i) + '</span>' + (msgs[i] ? '<br><span class="emsg">' + esc(msgs[i]) + '</span>' : '') + '<br>' +
        solution(q) + tag(q) + ' <button type="button" class="ghost mini force" data-i="' + i + '" title="Úsalo si tu respuesta es correcta pero el corrector no la ha reconocido">Cuenta como buena</button></div>';
    }
    function result() {
      var goods = [], fails = [];
      QS.forEach(function (q, i) { (auto[i] || forced[i] ? goods : fails).push(i + 1); });
      var ok = goods.length, N = QS.length, nf = Object.keys(forced).filter(function (k) { return forced[k]; }).length;
      var h = '<h2>Resultado</h2><p class="big"><b>' + ok + '</b> de ' + N + ' (' + Math.round(100 * ok / N) + ' %)</p>';
      if (nf) h += '<p class="info">Incluye ' + nf + ' respuesta' + (nf > 1 ? 's' : '') + ' que has marcado tú como buena' + (nf > 1 ? 's' : '') + '.</p>';
      h += '<div class="two"><div class="card"><span class="k">Aciertos (' + goods.length + ')</span><p>' + (goods.join(', ') || 'Ninguno') + '</p></div>';
      h += '<div class="card"><span class="k">Fallos (' + fails.length + ')</span><p>' + (fails.length ? fails.map(function (n) { return '<a href="#q' + (n - 1) + '">' + n + '</a>'; }).join(', ') : 'Ninguno: examen perfecto.') + '</p></div></div>';
      if (fails.length) {
        h += '<h3>Repasa estos casos</h3><div class="tw"><table><tr><th>Nº</th><th>Enunciado</th><th>Tu respuesta</th><th>Respuesta correcta</th></tr>';
        fails.forEach(function (n) {
          var q = QS[n - 1];
          h += '<tr><td>' + n + '</td><td>' + (q.t === 'n' ? 'Nombra (dibujo)' : esc(q.n)) + '</td><td class="f">' + shown(n - 1) + '</td><td class="f good">' + (q.t === 'n' ? esc(q.n) : q.t === 'f' ? subs(q.lf) : 'el dibujo ' + 'ABCD'[q._ord.indexOf(0)]) + '</td></tr>';
        });
        h += '</table></div>';
      }
      var res = document.getElementById('result'); res.innerHTML = h; res.hidden = false;
      save(Math.round(100 * ok / N));
    }
    /* nota guardada en el navegador (se ve en las tarjetas de los exámenes) */
    var savedNow = null;
    function save(pct) {
      if (typeof EXFN === 'undefined') return;
      try {
        var k = 'orgEx:' + EXFN, r = JSON.parse(localStorage.getItem(k) || 'null') || {b: 0, n: 0};
        if (savedNow === null) { savedNow = r.b; r.n = (r.n || 0) + 1; }
        r.l = pct; r.b = Math.max(savedNow, pct); r.t = Date.now();
        localStorage.setItem(k, JSON.stringify(r));
        var s = document.querySelector('.xhero .xs');
        if (s) s.innerHTML = '<span class="l">Última: ' + r.l + ' %</span><span class="b' + (r.b < 50 ? ' lo' : '') + '">Mejor: ' + r.b + ' %</span>' + (r.n > 1 ? '<span class="l">' + r.n + ' veces</span>' : '');
      } catch (e) {}
    }
    document.getElementById('check').addEventListener('click', function () {
      if (corrected) return; corrected = true; forced = {};
      QS.forEach(function (q, i) {
        givens[i] = given(q, i, document);
        var r = judge(q, givens[i]); auto[i] = r.ok; msgs[i] = r.msg;
        var inp = document.getElementById('r' + i); if (inp) inp.readOnly = true;
        document.querySelectorAll('input[name="c' + i + '"]').forEach(function (x) { x.disabled = true; });
        paint(i);
      });
      result();
      document.getElementById('check').disabled = true;
      document.getElementById('result').scrollIntoView({behavior: 'smooth', block: 'start'});
    });
    list.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b || !corrected) return;
      var i = +b.dataset.i;
      if (b.classList.contains('force')) forced[i] = true; else if (b.classList.contains('unforce')) delete forced[i]; else return;
      paint(i); result();
    });
    document.getElementById('reset').addEventListener('click', function () {
      corrected = false; forced = {}; auto = []; givens = []; savedNow = null;
      cards(list, QS, false);
      document.getElementById('result').hidden = true; document.getElementById('check').disabled = false;
      window.scrollTo({top: 0, behavior: 'smooth'});
    });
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
    list.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      var i = +b.dataset.i, q = QS[i], fb = document.getElementById('f' + i), card = document.getElementById('q' + i);
      if (b.classList.contains('chk')) {
        var g = given(q, i, list), r = judge(q, g);
        card.classList.remove('ok', 'no'); card.classList.add(r.ok ? 'ok' : 'no');
        if (!(i in state)) state[i] = r.ok;
        fb.innerHTML = r.ok ? '<div class="fbok"><b>¡Correcto!</b>' + (q.t === 'n' && normName(g) !== normName(q.n) ? ' (El nombre que se enseña es <b>' + esc(q.n) + '</b>.)' : '') + '</div>' :
          '<div class="fbno"><b>Fallo.</b> ' + (r.msg ? '<span class="emsg">' + esc(r.msg) + '</span><br>' : '') + solution(q) +
          '<button type="button" class="ghost mini force" data-i="' + i + '">Cuenta como buena</button></div>';
        score();
      } else if (b.classList.contains('rvr')) {
        if (!(i in state)) state[i] = false;
        fb.innerHTML = '<div class="sw">' + solution(q) + '</div>';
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
    });
    list.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target.classList.contains('ans-in')) return;
      e.preventDefault();
      var i = +e.target.id.slice(1);
      list.querySelector('button.chk[data-i="' + i + '"]').click();
    });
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
  return {exam: exam, quiz: quiz, examples: examples, normName: normName, shuffle: shuffle, rng: rng, esc: esc};
})();
