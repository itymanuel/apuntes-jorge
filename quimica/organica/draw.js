/* Pinta en SVG el «layout» calculado en Python (draw.py). opt.hl: átomos resaltados (cadena principal),
   opt.num: {átomo: número}, opt.hl2: segundo resaltado (radical).
   El tamaño (viewBox) se calcula con TODO lo que se dibuja, números incluidos, para que nada se salga; los números
   se colocan en el primer hueco libre alrededor de su carbono para no tapar ningún texto. */
function drawMol(L, opt) {
  opt = opt || {};
  var hl = {}, hl2 = {}, num = opt.num || {};
  (opt.hl || []).forEach(function (a) { hl[a] = 1; });
  (opt.hl2 || []).forEach(function (a) { hl2[a] = 1; });
  var CW = 10.2, CWS = 6.6, NW = 6.8, out = [];
  var bx = [Infinity, Infinity, -Infinity, -Infinity];
  function grow(x0, y0, x1, y1) { bx[0] = Math.min(bx[0], x0); bx[1] = Math.min(bx[1], y0); bx[2] = Math.max(bx[2], x1); bx[3] = Math.max(bx[3], y1); }
  function tw(t) { var w = 0, p = ''; for (var i = 0; i < t.length; i++) { var c = t[i]; w += (/[0-9]/.test(c) && p && /[A-Za-z0-9)]/.test(p)) ? CWS : CW; p = c; } return w; }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function txt(t) {
    var s = '', p = '', sub = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i], d = /[0-9]/.test(c) && p && /[A-Za-z0-9)]/.test(p);
      if (d && !sub) { s += '<tspan class="sb" dy="4">'; sub = true; }
      if (!d && sub) { s += '</tspan><tspan dy="-4">'; sub = false; s += esc(c) + '</tspan>'; p = c; continue; }
      s += esc(c); p = c;
    }
    if (sub) s += '</tspan>';
    return s;
  }
  var segs = [];
  function line(x1, y1, x2, y2, o, cls) {
    var dx = x2 - x1, dy = y2 - y1, L2 = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L2, ny = dx / L2;
    var offs = o === 2 ? [-2.4, 2.4] : o === 3 ? [-3.4, 0, 3.4] : [0];
    segs.push([x1, y1, x2, y2]);
    offs.forEach(function (k) {
      var a = x1 + nx * k, b = y1 + ny * k, c = x2 + nx * k, d = y2 + ny * k;
      grow(Math.min(a, c) - 1.5, Math.min(b, d) - 1.5, Math.max(a, c) + 1.5, Math.max(b, d) + 1.5);
      out.push('<line class="' + (cls || 'bd') + '" x1="' + a.toFixed(1) + '" y1="' + b.toFixed(1) + '" x2="' + c.toFixed(1) + '" y2="' + d.toFixed(1) + '"/>');
    });
  }
  var it = L.i, nums = [], boxes = [], lab = {};
  // cajas de los textos (para que los números no los tapen)
  it.forEach(function (x) {
    if (x[0] !== 't') return;
    var r = [x[1] - 1, x[2] - 10, x[1] + tw(x[3]) + 1, x[2] + 13];
    boxes.push(r); grow(r[0], r[1], r[2], r[3]);
    x[4].forEach(function (a) { if (!lab[a]) lab[a] = r; });
  });
  // fondos de resaltado
  it.forEach(function (x) {
    if (x[0] !== 't') return;
    var a = x[4][0];
    if (hl[a] || hl2[a]) { out.push('<rect class="' + (hl[a] ? 'hb' : 'hb2') + '" x="' + (x[1] - 3) + '" y="' + (x[2] - 11) + '" width="' + (tw(x[3]) + 6) + '" height="22" rx="5"/>'); grow(x[1] - 4, x[2] - 12, x[1] + tw(x[3]) + 4, x[2] + 12); }
  });
  var ringNums = [];
  it.forEach(function (x) {
    if (x[0] === 'b') line(x[1], x[2], x[3], x[4], x[5]);
    else if (x[0] === 'p') {
      var P = x[1], A = x[2], O = x[3], c = x[5], n = P.length;
      for (var i = 0; i < n; i++) {
        var p = P[i], q = P[(i + 1) % n], ring = hl[A[i]] && hl[A[(i + 1) % n]];
        line(p[0], p[1], q[0], q[1], 1, ring ? 'bd rh' : 'bd');
        if (!x[4] && (O[i] === 2 || O[i] === 3)) {
          var kk = O[i] === 3 ? [0.78, 0.62] : [0.78];
          kk.forEach(function (f) {
            var p2 = [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f], q2 = [c[0] + (q[0] - c[0]) * f, c[1] + (q[1] - c[1]) * f];
            var mx = (p2[0] + q2[0]) / 2, my = (p2[1] + q2[1]) / 2;
            p2 = [mx + (p2[0] - mx) * 0.8, my + (p2[1] - my) * 0.8]; q2 = [mx + (q2[0] - mx) * 0.8, my + (q2[1] - my) * 0.8];
            line(p2[0], p2[1], q2[0], q2[1], 1);
          });
        }
        if (num[A[i]] !== undefined) ringNums.push([A[i], p, c]);
      }
      if (x[4]) {
        var r = 0;
        for (i = 0; i < n; i++) r += Math.sqrt(Math.pow(P[i][0] - c[0], 2) + Math.pow(P[i][1] - c[1], 2));
        r = r / n * 0.58;
        out.push('<circle class="bd" cx="' + c[0] + '" cy="' + c[1] + '" r="' + r.toFixed(1) + '" fill="none"/>');
      }
    }
  });
  // colocación de los números: el primer hueco sin textos ni otros números (y, si puede ser, sin enlaces)
  function over(a, b) { var ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), oy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return ox > 0 && oy > 0 ? ox * oy : 0; }
  function segHit(r) {
    var h = 0;
    segs.forEach(function (s) { for (var k = 0; k <= 6; k++) { var X = s[0] + (s[2] - s[0]) * k / 6, Y = s[1] + (s[3] - s[1]) * k / 6; if (X > r[0] && X < r[2] && Y > r[1] && Y < r[3]) { h++; break; } } });
    return h;
  }
  var placed = [];
  function place(t, cands, cls) {
    var w = NW * String(t).length, best = null;
    cands.forEach(function (c, k) {
      var r = [c[0], c[1] - 9, c[0] + w, c[1] + 2], s = 0;
      boxes.concat(placed).forEach(function (b) { s += over(r, b) * 100; });
      s += segHit(r) * 20 + k;
      if (!best || s < best[0]) best = [s, c, r];
    });
    placed.push(best[2]); grow(best[2][0] - 1, best[2][1] - 1, best[2][2] + 1, best[2][3] + 1);
    nums.push([best[1][0], best[1][1], t, cls]);
  }
  ringNums.forEach(function (z) {
    var p = z[1], c = z[2], w = NW * String(num[z[0]]).length, cands = [];
    var ang0 = Math.atan2(p[1] - c[1], p[0] - c[0]), R0 = Math.sqrt(Math.pow(p[0] - c[0], 2) + Math.pow(p[1] - c[1], 2));
    [0.36, -0.36, 0.6, -0.6, 0, 0.9, -0.9].forEach(function (da) {
      [1.27, 1.45, 1.65].forEach(function (f) {
        var a = ang0 + da, rr = R0 * f;
        cands.push([c[0] + rr * Math.cos(a) - w / 2, c[1] + rr * Math.sin(a) + 4]);
      });
    });
    place(num[z[0]], cands, 'nr');
  });
  it.forEach(function (x) {
    if (x[0] === 't') {
      var a = x[4][0];
      out.push('<text x="' + x[1] + '" y="' + (x[2] + 6) + '" class="' + (hl[a] ? 'th' : hl2[a] ? 'th2' : 'tx') + '">' + txt(x[3]) + '</text>');
    } else if (x[0] === 'n' && num[x[1]] !== undefined) {
      var t = num[x[1]], w = NW * String(t).length, r = lab[x[1]], cands = [[x[2], x[3]]];
      if (r) {
        var cx = (r[0] + r[2]) / 2;
        cands.push([r[2] + 1, r[1] + 3], [r[0] - w - 1, r[1] + 3], [cx - w / 2, r[1] - 1], [r[2] + 1, r[3] + 7], [r[0] - w - 1, r[3] + 7], [cx - w / 2, r[3] + 10],
                   [r[2] + 2, r[1] - 2], [r[0] - w - 2, r[1] - 2]);
      }
      place(t, cands, 'nc');
    }
  });
  nums.forEach(function (n) { out.push('<text class="' + n[3] + '" x="' + n[0].toFixed(1) + '" y="' + n[1].toFixed(1) + '">' + n[2] + '</text>'); });
  if (!isFinite(bx[0])) bx = [0, 0, L.w, L.h];
  var M = 6, x0 = bx[0] - M, y0 = bx[1] - M, w = bx[2] - bx[0] + 2 * M, h = bx[3] - bx[1] + 2 * M;
  return '<svg class="mol" viewBox="' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" style="min-width:calc(' + w.toFixed(0) + 'px * var(--smin,0))" role="img" aria-label="fórmula">' + out.join('') + '</svg>';
}
