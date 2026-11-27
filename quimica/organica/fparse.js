/* Analizador de fórmulas semidesarrolladas escritas en una línea (p. ej. CH3-CH(CH3)-CH2-CH=CH2).
   Construye el grafo de la molécula y lo compara como estructura (no como texto) con la solución. */
var FP = (function () {
  var VAL = {C: 4, O: 2, N: 3, F: 1, Cl: 1, Br: 1, I: 1, Na: 1, K: 1, Li: 1, Ag: 1, NO2: 1, Ph: 1};
  var HET = {O: 1, N: 1, F: 1, Cl: 1, Br: 1, I: 1, NO2: 1};
  var MET = {Na: 1, K: 1, Li: 1, Ag: 1};
  var TWO = {CL: 'Cl', BR: 'Br', NA: 'Na', LI: 'Li', AG: 'Ag'};
  var ONE = {C: 'C', H: 'H', O: 'O', N: 'N', I: 'I', F: 'F', K: 'K'};
  var SUB = '₀₁₂₃₄₅₆₇₈₉';

  function normalize(s) {
    s = (s || '').normalize('NFC');
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i], k = SUB.indexOf(c);
      if (k >= 0) { o += String(k); continue; }
      if ('‐‑‒–—―−'.indexOf(c) >= 0) { o += '-'; continue; }
      if (c === '≡') { o += '#'; continue; }
      if (c === '[' || c === '{') { o += '('; continue; }
      if (c === ']' || c === '}') { o += ')'; continue; }
      if (/\s/.test(c) || c === '·' || c === '|') continue;
      o += c;
    }
    return o;
  }

  function tokenize(s) {
    var t = [], i = 0, U = s.toUpperCase();
    while (i < s.length) {
      var c = s[i];
      if (c === '-') { t.push({t: 'b', o: 1}); i++; continue; }
      if (c === '=') { t.push({t: 'b', o: 2}); i++; continue; }
      if (c === '#') { t.push({t: 'b', o: 3}); i++; continue; }
      if (c === '(') { t.push({t: '('}); i++; continue; }
      if (c === ')') {
        i++; var d = '';
        while (i < s.length && /[0-9]/.test(s[i])) d += s[i++];
        t.push({t: ')', n: d ? parseInt(d, 10) : 1}); continue;
      }
      if (/[0-9]/.test(c)) return {err: 'Hay un número suelto («' + c + '») que no va detrás de ningún símbolo.'};
      var el = null, len = 0;
      if (U.substr(i, 4) === 'C6H5') { el = 'Ph'; len = 4; }
      else if (U.substr(i, 3) === 'NO2') { el = 'NO2'; len = 3; }
      else if (U.substr(i, 3) === 'O2N') { el = 'NO2'; len = 3; }
      else if (TWO[U.substr(i, 2)]) { el = TWO[U.substr(i, 2)]; len = 2; }
      else if (ONE[U[i]]) { el = ONE[U[i]]; len = 1; }
      if (!el) return {err: 'No entiendo el símbolo «' + c + '».'};
      i += len;
      var d2 = '';
      if (el !== 'NO2' && el !== 'Ph') while (i < s.length && /[0-9]/.test(s[i])) d2 += s[i++];
      t.push({t: 'el', el: el, n: d2 ? parseInt(d2, 10) : 1});
    }
    return {tokens: t};
  }

  // ---------- análisis sintáctico: cadena de unidades unidas por enlaces
  function Parser(tok) { this.t = tok; this.i = 0; }
  Parser.prototype.peek = function () { return this.t[this.i]; };
  Parser.prototype.matchClose = function (i) {
    var d = 0;
    for (var k = i; k < this.t.length; k++) {
      if (this.t[k].t === '(') d++;
      else if (this.t[k].t === ')') { d--; if (d === 0) return k; }
    }
    return -1;
  };
  Parser.prototype.segment = function () {
    var seg = [], hasC = false;
    while (this.i < this.t.length && this.t[this.i].t === 'el') {
      var x = this.t[this.i];
      if ((x.el === 'C' || x.el === 'Ph') && hasC) break;
      if (x.el === 'C' || x.el === 'Ph') hasC = true;
      seg.push(x); this.i++;
      if (x.el === 'Ph') break;
    }
    return seg;
  };
  Parser.prototype.chain = function () {
    // devuelve {units:[...], bonds:[orden entre unidades]}; termina en ')' o al final
    var units = [], bonds = [], pendingBond = null, first = true;
    while (this.i < this.t.length) {
      var x = this.peek();
      if (x.t === ')') break;
      if (x.t === 'b') {
        if (pendingBond !== null || first) {
          if (first && units.length === 0) return {err: 'La fórmula no puede empezar por un enlace.'};
          return {err: 'Hay dos enlaces seguidos.'};
        }
        pendingBond = x.o; this.i++; continue;
      }
      if (x.t === '(') {
        var close = this.matchClose(this.i);
        if (close < 0) return {err: 'Falta cerrar un paréntesis.'};
        var after = this.t[close + 1];
        if (units.length > 0 && pendingBond === null) {
          // rama del último grupo
          this.i++;
          var bo = 1;
          if (this.peek() && this.peek().t === 'b') { bo = this.peek().o; this.i++; }
          var br = this.chain();
          if (br.err) return br;
          var cl = this.peek(); this.i++;
          units[units.length - 1].br.push({ch: br, n: cl.n, o: bo});
          continue;
        }
        if (after && after.t === 'el') {
          // ramas delante del grupo: (CH3)2CH-
          var pre = [];
          while (this.peek() && this.peek().t === '(') {
            this.i++;
            var b2 = this.chain();
            if (b2.err) return b2;
            var c2 = this.peek(); this.i++;
            pre.push({ch: b2, n: c2.n, o: 1});
          }
          var sg = this.segment();
          if (!sg.length) return {err: 'Después de un paréntesis falta el grupo al que se une.'};
          if (units.length) bonds.push(pendingBond === null ? 1 : pendingBond);
          units.push({seg: sg, br: [], pre: pre});
          pendingBond = null; first = false;
          continue;
        }
        // repetición: -(CH2)4-
        this.i++;
        var inner = this.chain();
        if (inner.err) return inner;
        var c3 = this.peek(); this.i++;
        for (var r = 0; r < c3.n; r++) {
          var cp = clone(inner);
          for (var u = 0; u < cp.units.length; u++) {
            if (u === 0) { if (units.length) bonds.push(pendingBond === null ? 1 : pendingBond); pendingBond = null; }
            else bonds.push(cp.bonds[u - 1]);
            units.push(cp.units[u]);
          }
        }
        first = false;
        continue;
      }
      var seg = this.segment();
      if (!seg.length) return {err: 'Fórmula mal escrita.'};
      if (units.length) bonds.push(pendingBond === null ? 1 : pendingBond);
      else if (pendingBond !== null) return {err: 'La fórmula no puede empezar por un enlace.'};
      units.push({seg: seg, br: [], pre: []});
      pendingBond = null; first = false;
    }
    if (pendingBond !== null) return {err: 'La fórmula termina en un enlace sin nada detrás.'};
    if (!units.length) return {err: 'Paréntesis vacío.'};
    // un «H» suelto (H-COO-…, …-COO-H) se une al grupo de al lado
    for (var k = 0; k < units.length; k++) {
      var onlyH = units[k].seg.length && units[k].seg.every(function (x) { return x.el === 'H'; });
      if (!onlyH || units[k].br.length || units[k].pre.length || units.length === 1) continue;
      if (k < units.length - 1) { units[k + 1].seg = units[k].seg.concat(units[k + 1].seg); bonds.splice(k, 1); }
      else { units[k - 1].seg = units[k - 1].seg.concat(units[k].seg); bonds.splice(k - 1, 1); }
      units.splice(k, 1); k--;
    }
    return {units: units, bonds: bonds};
  };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function segText(seg) {
    return seg.map(function (x) { return (x.el === 'Ph' ? 'C6H5' : x.el) + (x.n > 1 ? x.n : ''); }).join('');
  }

  // ---------- interpretación de una unidad: qué átomo se une con qué
  function solveUnit(seg, extHead, extTail) {
    // átomos pesados y fichas de H
    var heavy = [], hs = [];
    seg.forEach(function (x, k) {
      if (x.el === 'H') hs.push({k: k, n: x.n});
      else for (var r = 0; r < x.n; r++) heavy.push({el: x.el, k: k});
    });
    if (!heavy.length) return {err: 'Un grupo solo con H.'};
    var nH = heavy.length;
    // enlaces internos según la regla «cada heteroátomo con el carbono más cercano»
    var intra = [];
    for (var a = 0; a < nH; a++) {
      var e = heavy[a].el;
      if (e === 'C' || e === 'Ph') continue;
      var tgt = -1;
      if (MET[e]) {
        for (var p = a - 1; p >= 0; p--) if (heavy[p].el === 'O') { tgt = p; break; }
        if (tgt < 0) for (p = a + 1; p < nH; p++) if (heavy[p].el === 'O') { tgt = p; break; }
      } else {
        for (p = a - 1; p >= 0; p--) if (heavy[p].el === 'C') { tgt = p; break; }
        if (tgt < 0) for (p = a + 1; p < nH; p++) if (heavy[p].el === 'C') { tgt = p; break; }
      }
      if (tgt < 0) {
        if (nH === 1) continue;
        return {err: 'No sé cómo se unen los átomos de «' + segText(seg) + '».'};
      }
      intra.push([a, tgt]);
    }
    // opciones para cada ficha de H: con el átomo pesado anterior o con el siguiente
    var hopts = hs.map(function (h) {
      var prev = -1, next = -1;
      for (var a2 = 0; a2 < nH; a2++) { if (heavy[a2].k < h.k) prev = a2; if (heavy[a2].k > h.k && next < 0) next = a2; }
      var o = [];
      if (prev >= 0) o.push(prev);
      if (next >= 0) o.push(next);
      return o;
    });
    var heads = extHead ? order(nH, 'first') : [-1];
    var tails = extTail ? order(nH, 'last') : [-1];
    var combos = cartesian(hopts);
    for (var ci = 0; ci < combos.length; ci++) {
      for (var hi = 0; hi < heads.length; hi++) {
        for (var ti = 0; ti < tails.length; ti++) {
          var r = tryFill(heavy, hs, combos[ci], intra, heads[hi], tails[ti], extHead, extTail);
          if (r) return r;
        }
      }
    }
    return {err: 'bad', seg: seg};
  }
  function order(n, pref) {
    var o = [];
    if (pref === 'first') for (var i = 0; i < n; i++) o.push(i);
    else for (var j = n - 1; j >= 0; j--) o.push(j);
    return o;
  }
  function cartesian(opts) {
    var res = [[]];
    opts.forEach(function (o) {
      var nr = [];
      res.forEach(function (r) { o.forEach(function (x) { nr.push(r.concat([x])); }); });
      res = nr;
    });
    return res;
  }
  function maxOrder(e1, e2) {
    if (MET[e1] || MET[e2] || e1 === 'F' || e1 === 'Cl' || e1 === 'Br' || e1 === 'I' || e2 === 'F' || e2 === 'Cl' ||
      e2 === 'Br' || e2 === 'I' || e1 === 'NO2' || e2 === 'NO2' || e1 === 'Ph' || e2 === 'Ph') return 1;
    if (e1 === 'O' || e2 === 'O') return 2;
    return 3;
  }
  function tryFill(heavy, hs, hass, intra, head, tail, extHead, extTail) {
    var n = heavy.length, rem = [], H = [];
    for (var a = 0; a < n; a++) { rem.push(VAL[heavy[a].el]); H.push(0); }
    hs.forEach(function (h, k) { H[hass[k]] += h.n; rem[hass[k]] -= h.n; });
    var bonds = intra.map(function (b) { return [b[0], b[1], 1]; });
    bonds.forEach(function (b) { rem[b[0]]--; rem[b[1]]--; });
    if (head >= 0) rem[head] -= extHead;
    if (tail >= 0) rem[tail] -= extTail;
    for (a = 0; a < n; a++) if (rem[a] < 0) return null;
    bonds.forEach(function (b) {
      var mo = maxOrder(heavy[b[0]].el, heavy[b[1]].el);
      while (rem[b[0]] > 0 && rem[b[1]] > 0 && b[2] < mo) { b[2]++; rem[b[0]]--; rem[b[1]]--; }
    });
    for (a = 0; a < n; a++) if (rem[a] !== 0) return null;
    // el H no puede ir en un metal ni en un halógeno
    for (a = 0; a < n; a++) if (H[a] && VAL[heavy[a].el] === 1) return null;
    return {heavy: heavy, H: H, bonds: bonds, head: head, tail: tail};
  }

  // ---------- construcción del grafo
  function build(ch, G, incoming) {
    // incoming: {atom, o} o null. Devuelve índice del átomo de cabeza
    var prevTail = null;
    for (var u = 0; u < ch.units.length; u++) {
      var U = ch.units[u];
      var inO = u === 0 ? (incoming ? incoming.o : 0) : ch.bonds[u - 1];
      var preO = 0;
      U.pre.forEach(function (b) { preO += b.o * b.n; });
      var outO = u < ch.units.length - 1 ? ch.bonds[u] : 0;
      var brO = 0;
      U.br.forEach(function (b) { brO += b.o * b.n; });
      var headExt = inO + preO, tailExt = outO + brO;
      var sol;
      if (U.seg.length && headExt && tailExt) {
        // la cabeza y la cola pueden ser el mismo átomo
        sol = solveUnit(U.seg, headExt, tailExt);
        if (sol.err) {
          var alt = solveSame(U.seg, headExt + tailExt);
          if (alt) sol = alt;
        }
      } else sol = solveUnit(U.seg, headExt, tailExt);
      if (sol.err) return {err: unitError(U.seg, headExt + tailExt)};
      var base = G.a.length;
      sol.heavy.forEach(function (x, k) { G.a.push(x.el); G.h.push(sol.H[k]); G.txt.push(segText(U.seg)); });
      sol.bonds.forEach(function (b) { G.b.push([base + b[0], base + b[1], b[2]]); });
      var head = base + (sol.head >= 0 ? sol.head : 0), tail = base + (sol.tail >= 0 ? sol.tail : sol.heavy.length - 1);
      if (u === 0 && incoming) G.b.push([incoming.atom, head, incoming.o]);
      if (u > 0) G.b.push([prevTail, head, ch.bonds[u - 1]]);
      for (var p = 0; p < U.pre.length; p++)
        for (var r = 0; r < U.pre[p].n; r++) {
          var x = build(U.pre[p].ch, G, {atom: head, o: U.pre[p].o});
          if (x && x.err) return x;
        }
      for (p = 0; p < U.br.length; p++)
        for (r = 0; r < U.br[p].n; r++) {
          var y = build(U.br[p].ch, G, {atom: tail, o: U.br[p].o});
          if (y && y.err) return y;
        }
      prevTail = tail;
    }
    return null;
  }
  function solveSame(seg, ext) {
    // una sola posición para todos los enlaces externos
    var heavy = [];
    seg.forEach(function (x) { if (x.el !== 'H') for (var r = 0; r < x.n; r++) heavy.push(x); });
    for (var a = 0; a < heavy.length; a++) {
      var s = solveUnitFixed(seg, a, ext);
      if (s) return s;
    }
    return null;
  }
  function solveUnitFixed(seg, atom, ext) {
    var r = solveUnit(seg, ext, 0);
    if (!r.err && r.head === atom) { r.tail = atom; return r; }
    return null;
  }
  function unitError(seg, ext) {
    var t = segText(seg);
    var heavy = seg.filter(function (x) { return x.el !== 'H'; });
    if (heavy.length === 1 && heavy[0].el === 'C' && heavy[0].n === 1) {
      var h = 0; seg.forEach(function (x) { if (x.el === 'H') h += x.n; });
      var tot = h + ext;
      if (tot < 4) return 'El carbono «' + t + '» solo tiene ' + tot + ' enlaces: le ' + (4 - tot === 1 ? 'falta 1' : 'faltan ' + (4 - tot)) + ' (revisa los H o los dobles/triples enlaces).';
      return 'El carbono «' + t + '» tiene ' + tot + ' enlaces y un carbono solo puede tener 4 (revisa los H, las ramas y los dobles/triples enlaces).';
    }
    return 'Los enlaces de «' + t + '» no cuadran (revisa los H y cómo está unido).';
  }

  function expandPh(G) {
    var n = G.a.length;
    for (var i = 0; i < n; i++) {
      if (G.a[i] !== 'Ph') continue;
      G.a[i] = 'C'; G.h[i] = 0;
      var prev = i, ring = [i];
      for (var k = 0; k < 5; k++) {
        G.a.push('C'); G.h.push(1); G.txt.push('C6H5');
        var j = G.a.length - 1;
        G.b.push([prev, j, 'a']); prev = j; ring.push(j);
      }
      G.b.push([prev, i, 'a']);
    }
  }

  function parse(str) {
    var s = normalize(str);
    if (!s) return {ok: false, err: 'Respuesta vacía.'};
    var tk = tokenize(s);
    if (tk.err) return {ok: false, err: tk.err};
    var p = new Parser(tk.tokens);
    var ch = p.chain();
    if (ch.err) return {ok: false, err: ch.err};
    if (p.i < tk.tokens.length) return {ok: false, err: 'Sobra un paréntesis de cierre.'};
    var G = {a: [], h: [], b: [], txt: []};
    var e = build(ch, G, null);
    if (e && e.err) return {ok: false, err: e.err};
    expandPh(G);
    return {ok: true, g: {a: G.a, b: G.b}};
  }

  // ---------- comparación de grafos (isomorfismo)
  function prep(g) {
    var n = g.a.length, adj = [], deg = [];
    for (var i = 0; i < n; i++) { adj.push({}); }
    g.b.forEach(function (b) { var o = b[2] === 'a' ? 1.5 : b[2]; adj[b[0]][b[1]] = o; adj[b[1]][b[0]] = o; });
    var lab = [];
    for (i = 0; i < n; i++) {
      var os = Object.keys(adj[i]).map(function (k) { return adj[i][k]; }).sort();
      lab.push(g.a[i] + '|' + os.join(','));
    }
    // refinamiento (Weisfeiler-Lehman)
    for (var it = 0; it < 3; it++) {
      var nl = [];
      for (i = 0; i < n; i++) {
        var ns = Object.keys(adj[i]).map(function (k) { return adj[i][k] + ':' + lab[k]; }).sort();
        nl.push(lab[i] + '[' + ns.join(';') + ']');
      }
      lab = nl.map(function (x) { return hash(x); });
    }
    return {n: n, adj: adj, lab: lab};
  }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'h' + h; }
  function iso(g1, g2) {
    var A = prep(g1), B = prep(g2);
    if (A.n !== B.n) return false;
    if (A.lab.slice().sort().join() !== B.lab.slice().sort().join()) return false;
    var map = {}, used = {};
    // orden BFS en B
    var ord = [], seen = {};
    for (var s = 0; s < B.n; s++) {
      if (seen[s]) continue;
      var q = [s]; seen[s] = 1;
      while (q.length) { var x = q.shift(); ord.push(x); Object.keys(B.adj[x]).forEach(function (k) { if (!seen[k]) { seen[k] = 1; q.push(+k); } }); }
    }
    function rec(k) {
      if (k === ord.length) return true;
      var b = ord[k];
      for (var a = 0; a < A.n; a++) {
        if (used[a] || A.lab[a] !== B.lab[b]) continue;
        var ok = true;
        for (var nb in B.adj[b]) {
          if (map[nb] !== undefined) {
            if (A.adj[a][map[nb]] !== B.adj[b][nb]) { ok = false; break; }
          }
        }
        if (!ok) continue;
        map[b] = a; used[a] = 1;
        if (rec(k + 1)) return true;
        delete map[b]; delete used[a];
      }
      return false;
    }
    return rec(0);
  }
  function formula(g) {
    var c = {}, adj = [];
    for (var i = 0; i < g.a.length; i++) adj.push(0);
    g.b.forEach(function (b) { var o = b[2] === 'a' ? 1.5 : b[2]; adj[b[0]] += o; adj[b[1]] += o; });
    for (i = 0; i < g.a.length; i++) {
      var e = g.a[i];
      if (e === 'NO2') { c.N = (c.N || 0) + 1; c.O = (c.O || 0) + 2; }
      else c[e] = (c[e] || 0) + 1;
      c.H = (c.H || 0) + Math.round(VAL[e] - adj[i]);
    }
    var keys = ['C', 'H'].concat(Object.keys(c).filter(function (k) { return k !== 'C' && k !== 'H'; }).sort());
    return keys.filter(function (k) { return c[k]; }).map(function (k) { return k + (c[k] > 1 ? c[k] : ''); }).join('');
  }
  function check(str, target) {
    var r = parse(str);
    if (!r.ok) return {ok: false, err: r.err};
    if (iso(r.g, target)) return {ok: true};
    var f1 = formula(r.g), f2 = formula(target);
    var msg = f1 === f2 ? 'Tiene los mismos átomos (' + f1 + ') pero están unidos de otra forma: es otro compuesto (un isómero).'
      : 'Tu fórmula corresponde a ' + f1 + ' y la correcta a ' + f2 + '.';
    return {ok: false, msg: msg};
  }
  return {parse: parse, iso: iso, formula: formula, check: check, normalize: normalize};
})();
if (typeof module !== 'undefined') module.exports = FP;
