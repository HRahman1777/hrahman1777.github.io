/* The background: thousands of points and links in 3D, drawn with WebGL and no libraries.
   Scrolling morphs one shape into the next: name -> servers -> word vectors -> neural network -> thank you. */
(function () {
  "use strict";

  var root = document.documentElement;
  var canvas = document.getElementById("scene");
  var gl = canvas.getContext("webgl", { antialias: true, alpha: false, powerPreference: "high-performance" });
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var N = innerWidth <= 800 ? 6500 : 11500;

  /* Matched to <section data-scene="..."> in index.html.
     x, y: where the shape sits   dist: camera distance   turn, tilt: camera angle   sway: slow rotation   glow: brightness */
  var SCENES = {
    name:    { shape: "name",    x: 0,   y: 0.55, dist: 10, turn: 0,    tilt: 0,    sway: 0.05, glow: 1 },
    servers: { shape: "servers", x: 1.5, y: -2.6, dist: 13, turn: 0.62, tilt: 0.42, sway: 0.10, glow: 0.55 },
    routes:  { shape: "servers", x: 0,   y: -1.6, dist: 11, turn: 1.15, tilt: 0.75, sway: 0.10, glow: 0.4 },
    words:   { shape: "words",   x: 0,   y: 0,    dist: 11, turn: 0.2,  tilt: 0.15, sway: 0.35, glow: 0.3 },
    network: { shape: "network", x: 0,   y: 0,    dist: 12, turn: 0.55, tilt: 0.12, sway: 0.22, glow: 0.42 },
    thanks:  { shape: "thanks",  x: 0,   y: 0.4,  dist: 10, turn: 0,    tilt: 0,    sway: 0.05, glow: 1 }
  };

  /* Shared by points and links: turn the shape, push it away from the pointer, project it */
  var COMMON = [
    "precision highp float;",
    "uniform vec4 cam; uniform vec2 at; uniform float aspect, time; uniform vec3 wave; uniform vec2 mouse;",
    "vec3 place(vec3 p){",
    "  float c=cos(cam.y), s=sin(cam.y); p=vec3(c*p.x+s*p.z, p.y, c*p.z-s*p.x);",
    "  c=cos(cam.z); s=sin(cam.z); p=vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z);",
    "  p.xy+=at;",
    "  vec2 d=p.xy-mouse; float l=length(d)+.001; p.xy+=d/l*exp(-l*l*1.6)*.42; p.z+=exp(-l*l*1.2)*.5;",
    "  d=p.xy-wave.xy; l=length(d)+.001; float r=l-wave.z*6.; float k=exp(-r*r*3.)*exp(-wave.z*1.6); p.xy+=d/l*k*.55; p.z+=k*1.2;",
    "  return p;",
    "}",
    "vec4 project(vec3 p){ float w=max(cam.x-p.z,.05); return vec4(p.x*2./aspect, p.y*2., (w-20.)*.04*w, w); }"
  ].join("\n");

  var POINT_V = COMMON + [
    "attribute vec4 a, b; attribute vec2 ta, tb; attribute vec2 seed; uniform float mixT, px, glow;",
    "varying vec4 col; varying float soft;",
    "void main(){",
    "  float e=smoothstep(seed.x*.45,seed.x*.45+.55,mixT); vec3 p=mix(a.xyz,b.xyz,e); float m=e*(1.-e);",
    "  p+=m*vec3(sin(seed.y*40.+p.y),cos(seed.y*61.+p.x),sin(seed.y*83.))*vec3(5.,4.,9.);",
    "  p+=.022*vec3(sin(time*.9+seed.y*90.),cos(time*.8+seed.y*70.),0.);",
    "  p=place(p); gl_Position=project(p); float w=gl_Position.w;",
    "  float blur=clamp(abs(w-cam.x)*.10-.12,0.,1.);",
    "  float s=mix(a.w,b.w,e)*px*2./w; float grown=s*(1.+blur*2.6);",
    "  gl_PointSize=clamp(grown,1.2,64.);",
    "  float tint=mix(ta.x,tb.x,e), power=mix(ta.y,tb.y,e);",
    "  vec3 c=mix(vec3(.10,.62,.86),vec3(.72,.97,1.),clamp(tint,0.,1.)); c=mix(c,vec3(1.,.48,.32),clamp(tint-1.,0.,1.));",
    "  float tw=.82+.18*sin(time*1.7+seed.y*200.);",
    "  float a1=power*tw*glow/(1.+blur*7.)*smoothstep(.4,2.5,w)*smoothstep(34.,12.,w);",
    "  a1*=min(1.,grown/1.2); col=vec4(c,a1*(1.+m*1.5)); soft=mix(.55,.9,1.-blur);",
    "}"
  ].join("\n");
  var POINT_F = "precision mediump float; varying vec4 col; varying float soft;" +
    "void main(){ float r=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,soft*.75,r); gl_FragColor=vec4(col.rgb*col.a*a,1.); }";

  var LINK_V = COMMON + [
    "attribute vec3 p, q; attribute vec4 k; uniform float show, glow; uniform vec2 res;",
    "varying float v, phase, power, len, side;",
    "void main(){",
    "  vec3 P=place(p), Q=place(q); vec4 A=project(P), B=project(Q);",
    "  vec2 sa=A.xy/A.w*res, sb=B.xy/B.w*res; vec2 d=sb-sa; float l=max(length(d),.001); vec2 n=vec2(-d.y,d.x)/l;",
    "  vec4 O=mix(A,B,k.x); O.xy+=n*k.y*1.7/res*O.w; gl_Position=O;",
    "  v=k.x; side=k.y; phase=k.z; len=distance(P,Q); power=k.w*show*glow*smoothstep(.6,3.,O.w)*smoothstep(32.,12.,O.w);",
    "}"
  ].join("\n");
  var LINK_F = [
    "precision mediump float; uniform float time; varying float v, phase, power, len, side;",
    "void main(){",
    "  float edge=1.-abs(side)*.75; vec3 c=vec3(.16,.62,.82)*power*edge;",
    "  if(phase>=0.){ float x=(fract(time*.22*(.6+phase)+phase*7.)*1.3-.1-v)*len; float t=x>0.?exp(-x*1.7):exp(-x*x*90.);",
    "    c+=mix(vec3(.55,.95,1.),vec3(1.,.5,.33),step(.5,fract(phase*13.)))*t*edge*min(power*3.2,1.); }",
    "  gl_FragColor=vec4(c,1.);",
    "}"
  ].join("\n");

  /* Deep blue air behind everything, with a light source high on the right */
  var AIR_V = "attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }";
  var AIR_F = [
    "precision mediump float; uniform vec2 res; uniform float glow, time;",
    "void main(){",
    "  vec2 u=(gl_FragCoord.xy-.5*res)/res.y; vec2 a=u-vec2(.55+.08*sin(time*.1),.42), b=u-vec2(-.7,-.30+.05*cos(time*.13));",
    "  vec3 c=vec3(.014,.055,.105)+vec3(.02,.25,.36)*exp(-dot(a,a)*1.9)*glow+vec3(.03,.10,.26)*exp(-dot(b,b)*2.2)*glow;",
    "  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5); gl_FragColor=vec4(c+(n-.5)*.012,1.);",
    "}"
  ].join("\n");

  var points, links, air, screen;
  function program(v, f) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
      var o = gl.createShader(s[0]);
      gl.shaderSource(o, s[1]); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var out = { p: p, u: {}, a: {} }, i, n;
    for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { n = gl.getActiveUniform(p, i).name; out.u[n] = gl.getUniformLocation(p, n); }
    for (i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { n = gl.getActiveAttrib(p, i).name; out.a[n] = gl.getAttribLocation(p, n); }
    return out;
  }
  if (!gl) { root.classList.add("no-scene"); return; }
  try { points = program(POINT_V, POINT_F); links = program(LINK_V, LINK_F); air = program(AIR_V, AIR_F); }
  catch (e) { console.warn("Background unavailable:", e.message); root.classList.add("no-scene"); return; }

  screen = buffer(new Float32Array([-1, -1, 3, -1, -1, 3]));

  /* ---- building shapes ---- */
  var seedValue = 7;
  function rnd() { seedValue = (seedValue * 16807) % 2147483647; return seedValue / 2147483647; }
  function bell() { return (rnd() + rnd() + rnd() + rnd() - 2) * 1.0; }
  function pick(list) { return list[Math.floor(rnd() * list.length)]; }

  /* A shape collects points [x, y, z, size, tint, power] and links [from, to, strength, pulse?] */
  function Shape() { this.pts = []; this.lines = []; }
  Shape.prototype.dot = function (x, y, z, size, tint, power) { this.pts.push([x, y, z, size, tint, power]); };
  Shape.prototype.link = function (p, q, strength, pulse) { this.lines.push([p, q, strength, pulse ? rnd() : -1]); };
  Shape.prototype.dust = function (wx, wy, wz) {
    while (this.pts.length < N) this.dot((rnd() - 0.5) * wx, (rnd() - 0.5) * wy, (rnd() - 0.6) * wz, 0.012 + rnd() * 0.022, rnd() * 0.6, 0.35);
  };
  Shape.prototype.upload = function () {
    var i, pos = new Float32Array(N * 4), look = new Float32Array(N * 2);
    for (i = this.pts.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = this.pts[i]; this.pts[i] = this.pts[j]; this.pts[j] = t; }
    for (i = 0; i < N; i++) {
      var p = this.pts[i];
      pos.set([p[0], p[1], p[2], p[3]], i * 4); look.set([p[4], p[5]], i * 2);
    }
    var corners = [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]], L = new Float32Array(this.lines.length * 60), o = 0;
    this.lines.forEach(function (l) {
      corners.forEach(function (c) {
        L.set(l[0], o); L.set(l[1], o + 3); L.set([c[0], c[1], l[3], l[2]], o + 6); o += 10;
      });
    });
    return { pos: buffer(pos), look: buffer(look), links: buffer(L), count: this.lines.length * 6 };
  };
  function buffer(data) {
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }

  /* Letters filled with linked points */
  function lettering(lines, share, maxWidth) {
    var S = new Shape(), aspect = innerWidth / innerHeight, c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
    var font = '800 200px "Anek Bangla", sans-serif', step = 178;
    x.font = font;
    var wide = Math.max.apply(null, lines.map(function (l) { return x.measureText(l).width; }));
    c.width = Math.ceil(wide) + 40; c.height = step * lines.length + 90;
    x.font = font; x.textAlign = "center"; x.fillStyle = "#fff";
    lines.forEach(function (l, i) { x.fillText(l, c.width / 2, step * (i + 1) - 10); });
    var data = x.getImageData(0, 0, c.width, c.height).data, i, area = 0;
    for (i = 3; i < data.length; i += 4) if (data[i] > 128) area++;
    var cell = Math.sqrt(area / (N * 0.68)), k = Math.min(share * 10 * aspect, maxWidth) / wide, grid = {};
    var cols = Math.floor(c.width / cell), rows = Math.floor(c.height / cell);
    var midY = (step * lines.length + 30) / 2;
    for (var r = 0; r < rows; r++) for (var q = 0; q < cols; q++) {
      var px = (q + 0.5 + (rnd() - 0.5) * 0.55) * cell, py = (r + 0.5 + (rnd() - 0.5) * 0.55) * cell;
      if (data[(Math.floor(py) * c.width + Math.floor(px)) * 4 + 3] < 128 || S.pts.length > N * 0.75) continue;
      var pt = [(px - c.width / 2) * k, (midY - py) * k, (rnd() - 0.5) * 0.35], hub = rnd() < 0.05;
      grid[r + "," + q] = pt;
      S.dot(pt[0], pt[1], pt[2], cell * k * (hub ? 1.3 : (innerWidth <= 800 ? 0.4 : 0.5) + rnd() * 0.36), hub ? (rnd() < 0.3 ? 2 : 1) : 0.35 + rnd() * 0.65, hub ? 1 : 0.85);
    }
    Object.keys(grid).forEach(function (key) {
      var a = key.split(",").map(Number);
      [[0, 1], [1, 0], [1, 1], [1, -1]].forEach(function (d) {
        var to = grid[(a[0] + d[0]) + "," + (a[1] + d[1])];
        if (to && rnd() < 0.42) S.link(grid[key], to, 0.5, false);
      });
    });
    /* long links leaving the letters, carrying signals */
    var all = Object.keys(grid);
    for (i = 0; i < 46; i++) {
      var from = grid[pick(all)], out = [from[0] + bell() * 5, from[1] + (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd() * 2.8), -rnd() * 5];
      S.link(from, out, 0.17, true); S.dot(out[0], out[1], out[2], 0.09, rnd() < 0.3 ? 2 : 1, 0.8);
    }
    /* a rolling floor of linked nodes running to the horizon */
    var fw = innerWidth <= 800 ? 26 : 58, fd = Math.floor(N * 0.17 / fw), floor = [];
    for (r = 0; r < fd; r++) for (q = 0; q < fw; q++) {
      var fx = (q - (fw - 1) / 2) * 0.82 * (1 + r * 0.02), fz = 4.5 - r * 0.72;
      var f = [fx, -4.3 + Math.sin(fx * 0.55 + r * 0.35) * 0.32 + Math.sin(r * 0.6 - fx * 0.3) * 0.28, fz];
      floor.push(f); S.dot(f[0], f[1], f[2], 0.05 + (rnd() < 0.05 ? 0.08 : 0), rnd() < 0.04 ? 2 : rnd() * 0.8, 0.8);
      if (q) S.link(floor[floor.length - 2], f, 0.24, rnd() < 0.05);
      if (r) S.link(floor[floor.length - 1 - fw], f, 0.24, rnd() < 0.05);
    }
    S.dust(30, 16, 14);
    return S.upload();
  }

  /* Racks of servers on a floor, joined by routed cables */
  function servers() {
    var S = new Shape(), racks = [], i, j;
    for (i = -5; i <= 5; i++) for (j = -4; j <= 4; j++) {
      if (rnd() < 0.34) continue;
      var h = 0.7 + Math.pow(rnd(), 2) * 2.6;
      racks.push({ x: i * 2.1, z: j * 2.1, h: h, w: 0.42 });
    }
    racks.forEach(function (r) {
      var c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (d) { return [r.x + d[0] * r.w, r.z + d[1] * r.w]; });
      for (var e = 0; e < 4; e++) {
        var a = c[e], b = c[(e + 1) % 4];
        S.link([a[0], 0, a[1]], [a[0], r.h, a[1]], 0.6);
        for (var y = 0; y <= r.h + 0.01; y += r.h / Math.max(2, Math.round(r.h / 0.32))) S.link([a[0], y, a[1]], [b[0], y, b[1]], y === 0 || y > r.h - 0.05 ? 0.6 : 0.26);
      }
    });
    for (i = 0; i < 110; i++) {
      var a = pick(racks), b = pick(racks);
      if (a === b || Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 9) continue;
      var lane = (rnd() - 0.5) * 0.7, corner = [b.x + lane, 0, a.z + lane];
      S.link([a.x, 0, a.z + lane], corner, 0.34, rnd() < 0.7); S.link(corner, [b.x + lane, 0, b.z], 0.34, rnd() < 0.7);
      S.dot(corner[0], 0, corner[2], 0.07, 1, 0.8);
    }
    while (S.pts.length < N * 0.9) {
      var r = pick(racks), side = Math.floor(rnd() * 4), t = rnd() * 2 - 1, rows = Math.max(2, Math.round(r.h / 0.32)), y = (Math.floor(rnd() * rows) + 0.5) * r.h / rows;
      t = Math.round(t * 5) / 5;
      var on = rnd();
      S.dot(r.x + (side === 0 ? -r.w : side === 1 ? r.w : t * r.w), y, r.z + (side === 2 ? -r.w : side === 3 ? r.w : t * r.w), 0.045, on < 0.06 ? 2 : on < 0.4 ? 1 : 0.1, on < 0.4 ? 0.9 : 0.5);
    }
    S.dust(34, 14, 26);
    return S.upload();
  }

  /* Word vectors: words with similar meaning sit close together */
  function words() {
    var S = new Shape(), groups = [], i;
    for (i = 0; i < 13; i++) {
      var t = i * 2.399, r = 1.8 + 4.6 * Math.sqrt(i / 13);
      groups.push({ c: [Math.cos(t) * r * 1.35, Math.sin(t) * r * 0.72, bell() * 3], s: 0.45 + rnd() * 0.6, tint: i % 5 === 2 ? 1.7 : rnd(), pts: [] });
    }
    while (S.pts.length < N * 0.82) {
      var g = pick(groups), p = [g.c[0] + bell() * g.s * 1.5, g.c[1] + bell() * g.s * 1.2, g.c[2] + bell() * g.s * 1.5];
      if (g.pts.length < 60) g.pts.push(p);
      S.dot(p[0], p[1], p[2], 0.022 + Math.pow(rnd(), 5) * 0.11, g.tint, 0.75);
    }
    groups.forEach(function (g, n) {
      g.pts.forEach(function (p) {
        g.pts.slice().sort(function (a, b) { return far(a, p) - far(b, p); }).slice(1, 3).forEach(function (q) { S.link(p, q, 0.42, rnd() < 0.05); });
      });
      for (var m = n + 1; m < groups.length; m++) if (far(g.c, groups[m].c) < 26) for (var e = 0; e < 3; e++) S.link(pick(g.pts), pick(groups[m].pts), 0.16, true);
    });
    S.dust(30, 18, 16);
    return S.upload();
  }
  function far(a, b) { return Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2); }

  /* A layered neural network, each neuron a small sphere of points */
  function network() {
    var S = new Shape(), layers = [[3, 3], [4, 4], [5, 4], [4, 4], [3, 2]], cells = [];
    layers.forEach(function (l, i) {
      var list = [];
      for (var a = 0; a < l[0]; a++) for (var b = 0; b < l[1]; b++) list.push([(i - 2) * 3.4, (a - (l[0] - 1) / 2) * 1.5, (b - (l[1] - 1) / 2) * 1.6]);
      if (i) cells[i - 1].forEach(function (p) { list.forEach(function (q) { if (rnd() < 0.62) S.link(p, q, 0.05 + Math.pow(rnd(), 3) * 0.4, rnd() < 0.3); }); });
      cells.push(list);
    });
    var flat = [].concat.apply([], cells), n = 0;
    flat.forEach(function (c) { S.dot(c[0], c[1], c[2], 0.2, rnd() < 0.2 ? 2 : 1, 0.9); });
    while (S.pts.length < N * 0.9) {
      var c = flat[n++ % flat.length], u = rnd() * 2 - 1, t = rnd() * 6.283, s = Math.sqrt(1 - u * u) * 0.3;
      S.dot(c[0] + s * Math.cos(t), c[1] + u * 0.3, c[2] + s * Math.sin(t), 0.024, rnd(), 0.7);
    }
    S.dust(32, 18, 18);
    return S.upload();
  }

  function cloud() { var S = new Shape(); while (S.pts.length < N) S.dot(bell() * 14, bell() * 8, bell() * 9 - 2, 0.03, rnd(), 0.5); return S.upload(); }

  var shapes = {}, seeds, shapedFor = "";
  function build() {
    var aspect = innerWidth / innerHeight, tall = aspect < 0.85, key = aspect.toFixed(2);
    if (key === shapedFor) return;
    [shapes.name, shapes.thanks].forEach(function (s) { if (s) [s.pos, s.look, s.links].forEach(function (b) { gl.deleteBuffer(b); }); });
    shapes.name = lettering(tall ? ["Hasibur", "Rahman"] : ["Hasibur Rahman"], tall ? 0.9 : 0.86, 19);
    shapes.thanks = lettering(["ধন্যবাদ"], 0.8, 9);
    if (!shapes.servers) {
      shapes.servers = servers(); shapes.words = words(); shapes.network = network(); shapes.cloud = cloud();
      var s = new Float32Array(N * 2); for (var i = 0; i < s.length; i++) s[i] = rnd();
      seeds = buffer(s);
    }
    shapedFor = key;
  }

  /* ---- which scene are we in? A scene holds while its section covers the middle of the screen ---- */
  var sections = [].slice.call(document.querySelectorAll("[data-scene]"));
  function current() {
    var mid = innerHeight / 2, last = null;
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].getBoundingClientRect(), S = SCENES[sections[i].dataset.scene];
      var pad = Math.min(r.height / 2, innerHeight * 0.5), from = r.top + pad, to = r.bottom - pad;
      if (mid < from) return last ? { a: last.S, b: S, t: (mid - last.to) / (from - last.to) } : { a: S, b: S, t: 0 };
      if (mid <= to) return { a: S, b: S, t: 0 };
      last = { S: S, to: to };
    }
    return { a: last.S, b: last.S, t: 0 };
  }

  /* ---- pointer ---- */
  var mouse = [99, 99], mouseTo = [99, 99], wave = [0, 0, 9], lean = 0;
  function world(e) { return [(e.clientX / innerWidth * 2 - 1) * 5 * innerWidth / innerHeight, (1 - e.clientY / innerHeight * 2) * 5]; }
  addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    if (mouse[0] === 99) mouse = world(e);
    mouseTo = world(e); lean = e.clientX / innerWidth - 0.5;
  }, { passive: true });
  addEventListener("pointerdown", function (e) { wave = world(e).concat(0); }, { passive: true });

  /* ---- drawing ---- */
  var quality = Math.min(devicePixelRatio || 1, 2), slow = 0, time = 20, intro = calm ? 1 : 0, playing = !calm, leanNow = 0;
  function attr(prog, name, buf, size, stride, offset) {
    var l = prog.a[name];
    if (l === undefined) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride || 0, offset || 0);
  }
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function draw() {
    build();
    var w = Math.round(innerWidth * quality), h = Math.round(innerHeight * quality);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    var now = current(), a = now.a, b = now.b, t = now.t, k = smooth(0, 1, t);
    function v(n) { return a[n] + (b[n] - a[n]) * k; }
    var A = shapes[a.shape], B = shapes[b.shape], same = a.shape === b.shape, phone = innerWidth <= 800;
    var showA = same ? 1 : 1 - smooth(0, 0.3, t), showB = same ? 0 : smooth(0.7, 1, t), m = same ? 0 : t;
    var glow = v("glow") * (phone && v("glow") < 0.95 ? 0.7 : 1);
    if (intro < 1 && t === 0) { A = shapes.cloud; B = shapes[a.shape]; m = intro; showA = 0; showB = smooth(0.75, 1, intro); }
    var cam = [v("dist"), v("turn") + Math.sin(time * 0.16) * v("sway") + leanNow * 0.22, v("tilt"), 0];

    gl.disable(gl.BLEND); gl.useProgram(air.p);
    gl.uniform2f(air.u.res, w, h); gl.uniform1f(air.u.glow, 0.45 + glow * 0.55); gl.uniform1f(air.u.time, time);
    attr(air, "p", screen, 2); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    function common(p) {
      gl.useProgram(p.p);
      gl.uniform4fv(p.u.cam, cam); gl.uniform2f(p.u.at, phone ? 0 : v("x"), v("y")); gl.uniform1f(p.u.aspect, w / h);
      gl.uniform1f(p.u.time, time); gl.uniform3fv(p.u.wave, wave); gl.uniform2fv(p.u.mouse, mouse); gl.uniform1f(p.u.glow, glow);
    }
    common(links);
    gl.uniform2f(links.u.res, w, h);
    [[A, showA], [B, showB]].forEach(function (s) {
      if (s[1] < 0.01) return;
      gl.uniform1f(links.u.show, s[1]);
      attr(links, "p", s[0].links, 3, 40, 0); attr(links, "q", s[0].links, 3, 40, 12); attr(links, "k", s[0].links, 4, 40, 24);
      gl.drawArrays(gl.TRIANGLES, 0, s[0].count);
    });
    common(points);
    gl.uniform1f(points.u.mixT, m); gl.uniform1f(points.u.px, h);
    attr(points, "a", A.pos, 4); attr(points, "b", B.pos, 4); attr(points, "ta", A.look, 2); attr(points, "tb", B.look, 2); attr(points, "seed", seeds, 2);
    gl.drawArrays(gl.POINTS, 0, N);
  }

  /* skip drawing while a solid band covers the whole screen */
  var solid = document.querySelector("[data-solid]");
  function covered() { var r = solid.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; }

  var before = 0, raf = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    var ms = t - before, dt = Math.min(ms, 50) / 1000; before = t;
    time += dt; intro = Math.min(1, intro + dt / 2.6); wave[2] += dt;
    for (var i = 0; i < 2; i++) mouse[i] += (mouseTo[i] - mouse[i]) * Math.min(1, dt * 9);
    leanNow += (lean - leanNow) * Math.min(1, dt * 2);
    if (covered()) return;
    if (ms > 26 && ms < 400) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 24 && quality > 0.7) { quality = Math.max(0.7, quality * 0.8); slow = 0; }
    draw();
  }
  function play(on) {
    playing = on; cancelAnimationFrame(raf);
    if (on) { before = performance.now(); raf = requestAnimationFrame(frame); } else { intro = 1; draw(); }
  }
  var queued = false;
  function still() {
    if (playing || queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; draw(); });
  }
  addEventListener("scroll", still, { passive: true });
  addEventListener("resize", still);
  canvas.addEventListener("webglcontextlost", function () { cancelAnimationFrame(raf); root.classList.add("no-scene"); });

  function start() { play(playing); }
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('800 60px "Anek Bangla"', "Hasibur"), document.fonts.load('800 60px "Anek Bangla"', "ধন্যবাদ")]).then(start, start);
  } else start();

  window.Scene = { play: play, isPlaying: function () { return playing; } };
})();
