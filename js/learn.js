/* A real neural network (2 inputs, two hidden layers, 1 output) trained in the browser by backpropagation. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var field = $("nn-field"), graph = $("nn-graph"), fx = field.getContext("2d"), gx = graph.getContext("2d");
  var SHAPE = [2, 8, 6, 1], W, V, data, rounds, G = 44, small = document.createElement("canvas");
  small.width = small.height = G;
  var sx = small.getContext("2d"), img = sx.createImageData(G, G);
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function reset() {
    rounds = 0; W = []; V = [];
    for (var l = 1; l < SHAPE.length; l++) {
      W.push([]); V.push([]);
      for (var j = 0; j < SHAPE[l]; j++) {
        var row = [];
        for (var i = 0; i <= SHAPE[l - 1]; i++) row.push((Math.random() * 2 - 1) * 1.6 / Math.sqrt(SHAPE[l - 1]));
        W[l - 1].push(row); V[l - 1].push(row.map(function () { return 0; }));
      }
    }
    data = [];
    for (var n = 0; n < 90; n++) {
      var t = Math.random() * Math.PI, c = n % 2, e = function () { return (Math.random() - 0.5) * 0.2; };
      data.push(c ? [Math.cos(t) * 0.62 - 0.26 + e(), Math.sin(t) * 0.72 - 0.22 + e(), 1] : [0.26 - Math.cos(t) * 0.62 + e(), 0.22 - Math.sin(t) * 0.72 + e(), 0]);
    }
  }
  function forward(x, y) {
    var acts = [[x, y]];
    W.forEach(function (layer, l) {
      acts.push(layer.map(function (row) {
        var s = row[row.length - 1];
        for (var i = 0; i < row.length - 1; i++) s += row[i] * acts[l][i];
        return l === W.length - 1 ? 1 / (1 + Math.exp(-s)) : Math.tanh(s);
      }));
    });
    return acts;
  }
  function train() {
    for (var b = 0; b < data.length; b++) {
      var d = data[Math.floor(Math.random() * data.length)], acts = forward(d[0], d[1]), delta = [acts[acts.length - 1][0] - d[2]];
      for (var l = W.length - 1; l >= 0; l--) {
        var back = acts[l].map(function () { return 0; });
        W[l].forEach(function (row, j) {
          for (var i = 0; i < row.length; i++) {
            var input = i < row.length - 1 ? acts[l][i] : 1;
            if (i < row.length - 1) back[i] += row[i] * delta[j];
            V[l][j][i] = 0.85 * V[l][j][i] - 0.012 * delta[j] * input; row[i] += V[l][j][i];
          }
        });
        delta = back.map(function (s, i) { return s * (1 - acts[l][i] * acts[l][i]); });
      }
    }
    rounds++;
  }
  function fit(c) {
    var r = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    c.getContext("2d").setTransform(r, 0, 0, r, 0, 0);
    return [w, h];
  }
  function draw() {
    var s = fit(field), i, x, y;
    for (y = 0; y < G; y++) for (x = 0; x < G; x++) {
      var p = forward((x + 0.5) / G * 2.4 - 1.2, 1.2 - (y + 0.5) / G * 2.4).pop()[0], o = (y * G + x) * 4;
      img.data[o] = 18 + p * 190; img.data[o + 1] = 96 + (1 - p) * 60 - p * 26; img.data[o + 2] = 80 + (1 - p) * 90; img.data[o + 3] = 255;
    }
    sx.putImageData(img, 0, 0);
    fx.imageSmoothingEnabled = true; fx.imageSmoothingQuality = "high"; fx.drawImage(small, 0, 0, s[0], s[1]);
    var right = 0;
    data.forEach(function (d) {
      right += (forward(d[0], d[1]).pop()[0] > 0.5 ? 1 : 0) === d[2] ? 1 : 0;
      fx.beginPath(); fx.arc((d[0] + 1.2) / 2.4 * s[0], (1.2 - d[1]) / 2.4 * s[1], 5, 0, 7);
      fx.fillStyle = d[2] ? "#ffb199" : "#a8f4ff"; fx.fill(); fx.lineWidth = 1.5; fx.strokeStyle = "#04101e"; fx.stroke();
    });
    $("nn-note").textContent = Math.round(right / data.length * 100) + "% correct after " + rounds.toLocaleString("en") + " rounds";

    s = fit(graph); gx.clearRect(0, 0, s[0], s[1]);
    var pos = SHAPE.map(function (n, l) {
      var list = [];
      for (i = 0; i < n; i++) list.push([14 + l / (SHAPE.length - 1) * (s[0] - 28), s[1] / 2 + (i - (n - 1) / 2) * (s[1] - 28) / 7.4]);
      return list;
    });
    W.forEach(function (layer, l) {
      layer.forEach(function (row, j) {
        for (var i = 0; i < row.length - 1; i++) {
          var a = pos[l][i], b = pos[l + 1][j], m = (a[0] + b[0]) / 2;
          gx.beginPath(); gx.moveTo(a[0], a[1]); gx.bezierCurveTo(m, a[1], m, b[1], b[0], b[1]);
          gx.strokeStyle = row[i] > 0 ? "#ff8a6b" : "#4fd9ea"; gx.globalAlpha = Math.min(0.9, 0.12 + Math.abs(row[i]) * 0.28); gx.lineWidth = Math.min(5, 0.5 + Math.abs(row[i]) * 1.1); gx.stroke();
        }
      });
    });
    gx.globalAlpha = 1;
    pos.forEach(function (l) { l.forEach(function (p) { gx.beginPath(); gx.arc(p[0], p[1], 8, 0, 7); gx.fillStyle = "#e9fbff"; gx.fill(); }); });
  }
  field.addEventListener("click", function (e) {
    var r = field.getBoundingClientRect(), side = document.querySelector('input[name="nn-side"]:checked').value;
    data.push([(e.clientX - r.left) / r.width * 2.4 - 1.2, 1.2 - (e.clientY - r.top) / r.height * 2.4, +side]);
    if (!running()) { for (var i = 0; i < 200; i++) train(); }
    draw();
  });
  $("nn-reset").addEventListener("click", function () { reset(); if (!running()) for (var i = 0; i < 500; i++) train(); draw(); });

  var seen = false;
  function running() { return !calm && !document.documentElement.classList.contains("paused"); }
  reset();
  if (calm) for (var i = 0; i < 500; i++) train();
  draw();
  addEventListener("resize", draw);
  new IntersectionObserver(function (es) {
    var on = es[es.length - 1].isIntersecting;
    if (on && !seen) { seen = true; requestAnimationFrame(loop); } else seen = on;
  }).observe(field);
  var tick = 0;
  function loop() {
    if (!seen) return;
    requestAnimationFrame(loop);
    if (!running() || ++tick % 2) return;
    if (rounds < 3000) train();
    draw();
  }
})();
