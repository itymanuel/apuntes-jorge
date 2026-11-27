/* Pinta en SVG el «layout» calculado en Python (draw.py). opt.hl: átomos resaltados (cadena principal),
   opt.num: {átomo: número}, opt.hl2: segundo resaltado (radical). */
function drawMol(L, opt) {
  opt = opt || {};
  var hl = {}, hl2 = {}, num = opt.num || {};
  (opt.hl || []).forEach(function (a) { hl[a] = 1; });
  (opt.hl2 || []).forEach(function (a) { hl2[a] = 1; });
  var CW = 10.2, CWS = 6.6, out = [];
  function tw(t) { var w = 0, p = ''; for (var i = 0; i < t.length; i++) { var c = t[i]; w += (/[0-9]/.test(c) && p && /[A-Za-z0-9]/.test(p)) ? CWS : CW; p = c; } return w; }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function txt(t) {
    var s = '', p = '', sub = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i], d = /[0-9]/.test(c) && p && /[A-Za-z0-9]/.test(p);
      if (d && !sub) { s += '<tspan class="sb" dy="4">'; sub = true; }
      if (!d && sub) { s += '</tspan><tspan dy="-4">'; sub = false; s += esc(c) + '</tspan>'; p = c; continue; }
      s += esc(c); p = c;
    }
    if (sub) s += '</tspan>';
    return s;
  }
  function line(x1, y1, x2, y2, o, cls) {
    var dx = x2 - x1, dy = y2 - y1, L2 = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L2, ny = dx / L2;
    var offs = o === 2 ? [-2.4, 2.4] : o === 3 ? [-3.4, 0, 3.4] : [0];
    offs.forEach(function (k) {
      out.push('<line class="' + (cls || 'bd') + '" x1="' + (x1 + nx * k).toFixed(1) + '" y1="' + (y1 + ny * k).toFixed(1) + '" x2="' + (x2 + nx * k).toFixed(1) + '" y2="' + (y2 + ny * k).toFixed(1) + '"/>');
    });
  }
  var it = L.i, nums = [];
  // fondos de resaltado
  it.forEach(function (x) {
    if (x[0] !== 't') return;
    var a = x[4][0];
    if (hl[a] || hl2[a]) out.push('<rect class="' + (hl[a] ? 'hb' : 'hb2') + '" x="' + (x[1] - 3) + '" y="' + (x[2] - 11) + '" width="' + (tw(x[3]) + 6) + '" height="22" rx="5"/>');
  });
  it.forEach(function (x) {
    if (x[0] === 'b') line(x[1], x[2], x[3], x[4], x[5]);
    else if (x[0] === 'p') {
      var P = x[1], A = x[2], O = x[3], c = x[5], n = P.length, inR = 0;
      for (var i = 0; i < n; i++) {
        var p = P[i], q = P[(i + 1) % n], ring = hl[A[i]] && hl[A[(i + 1) % n]];
        line(p[0], p[1], q[0], q[1], 1, ring ? 'bd rh' : 'bd');
        if (!x[4] && (O[i] === 2 || O[i] === 3)) {
          var f = 0.78, kk = O[i] === 3 ? [0.78, 0.62] : [0.78];
          kk.forEach(function (f) {
            var p2 = [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f], q2 = [c[0] + (q[0] - c[0]) * f, c[1] + (q[1] - c[1]) * f];
            var mx = (p2[0] + q2[0]) / 2, my = (p2[1] + q2[1]) / 2;
            p2 = [mx + (p2[0] - mx) * 0.8, my + (p2[1] - my) * 0.8]; q2 = [mx + (q2[0] - mx) * 0.8, my + (q2[1] - my) * 0.8];
            line(p2[0], p2[1], q2[0], q2[1], 1);
          });
        }
        if (num[A[i]] !== undefined) {
          var ang = Math.atan2(p[1] - c[1], p[0] - c[0]) + 0.36, rr = Math.sqrt(Math.pow(p[0] - c[0], 2) + Math.pow(p[1] - c[1], 2)) * 1.27;
          nums.push([c[0] + rr * Math.cos(ang) - 3, c[1] + rr * Math.sin(ang) + 4, num[A[i]], 'nr']);
        }
      }
      if (x[4]) {
        var r = 0;
        for (i = 0; i < n; i++) r += Math.sqrt(Math.pow(P[i][0] - c[0], 2) + Math.pow(P[i][1] - c[1], 2));
        r = r / n * 0.58;
        out.push('<circle class="bd" cx="' + c[0] + '" cy="' + c[1] + '" r="' + r.toFixed(1) + '" fill="none"/>');
      }
    }
  });
  it.forEach(function (x) {
    if (x[0] === 't') {
      var a = x[4][0];
      out.push('<text x="' + x[1] + '" y="' + (x[2] + 6) + '" class="' + (hl[a] ? 'th' : hl2[a] ? 'th2' : 'tx') + '">' + txt(x[3]) + '</text>');
    } else if (x[0] === 'n' && num[x[1]] !== undefined) nums.push([x[2], x[3], num[x[1]], 'nc']);
  });
  nums.forEach(function (n) { out.push('<text class="' + n[3] + '" x="' + n[0].toFixed(1) + '" y="' + n[1].toFixed(1) + '">' + n[2] + '</text>'); });
  var w = L.w, h = L.h;
  return '<svg class="mol" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="fórmula">' + out.join('') + '</svg>';
}
