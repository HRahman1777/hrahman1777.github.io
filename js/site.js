(function () {
  "use strict";

  /* Put your address between the quotes to show an email link and Copy button in the contact section. */
  var EMAIL = "";

  var $ = function (id) { return document.getElementById(id); };
  $("year").textContent = new Date().getFullYear();

  /* Run something once, when an element first comes into view */
  function onSight(el, fn, margin) {
    if (!("IntersectionObserver" in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); }
    }, { rootMargin: margin || "0px 0px -25% 0px" });
    io.observe(el);
  }

  /* ---- skills as linked nodes: [name, 1 = core technology, x%, y%] ---- */
  var GROUPS = [
    { title: "Languages", stars: [["PHP", 1, 15, 30], ["JavaScript", 1, 45, 20], ["Go", 1, 32, 66], ["Python", 0, 72, 40], ["C / C++", 0, 62, 80], ["Java", 0, 90, 68]], lines: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [1, 2]] },
    { title: "Backend and web", stars: [["Node.js", 1, 20, 26], ["REST APIs", 1, 50, 50], ["Laravel", 0, 16, 74], ["React", 0, 78, 22], ["Vue", 0, 88, 62], ["Bootstrap", 0, 60, 86]], lines: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5]] },
    { title: "Data, infrastructure and AI", stars: [["MySQL, RDBMS", 1, 24, 30], ["Docker", 1, 62, 22], ["Firebase", 0, 16, 78], ["Machine learning", 0, 52, 72], ["Git", 0, 88, 54]], lines: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 3]] },
    { title: "Learning now", stars: [["Redis", 0, 16, 34], ["RabbitMQ", 0, 42, 20], ["BullMQ", 0, 34, 72], ["Distributed systems in Go", 0, 70, 48], ["AI automation", 0, 70, 86]], lines: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]] }
  ];
  $("stars").innerHTML = GROUPS.map(function (g) {
    return '<div class="group"><h3>' + g.title + '</h3><div class="chart">' +
      '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      g.lines.map(function (l) {
        var a = g.stars[l[0]], b = g.stars[l[1]];
        return '<line x1="' + a[2] + '" y1="' + a[3] + '" x2="' + b[2] + '" y2="' + b[3] + '"/>';
      }).join("") + "</svg>" +
      g.stars.map(function (s, i) {
        var size = s[1] ? 30 : 14;
        return '<div class="star' + (s[1] ? " core" : "") + '" style="left:' + s[2] + "%;top:" + s[3] + "%;--s:" + size + "px;--d:-" + i * 1.3 + 's"><i></i><span>' + s[0] + "</span></div>";
      }).join("") + "</div></div>";
  }).join("");

  /* ---- Word-Filter: the same three rules as helper/filterWord.js ---- */
  $("wf-tiles").innerHTML = [1, 2, 3, 4, 5].map(function (n) {
    return '<input id="wf-' + n + '" maxlength="1" placeholder=" " aria-label="Letter ' + n + '" autocomplete="off" autocapitalize="none" spellcheck="false">';
  }).join("");
  var tiles = [].slice.call($("wf-tiles").children);
  function filter() {
    [$("wf-has"), $("wf-not")].concat(tiles).forEach(function (el) {
      var clean = el.value.toLowerCase().replace(/[^a-z]/g, "");
      if (clean !== el.value) el.value = clean;
    });
    var has = $("wf-has").value.split(""), not = $("wf-not").value.split("");
    var found = window.WORDS.filter(function (w) {
      return has.every(function (c) { return w.indexOf(c) >= 0; }) &&
        not.every(function (c) { return w.indexOf(c) < 0; }) &&
        tiles.every(function (t, i) { return !t.value || w[i] === t.value; });
    }).sort();
    $("wf-count").textContent = found.length === 1 ? "1 word left" : found.length.toLocaleString("en") + " words left";
    $("wf-list").innerHTML = found.slice(0, 120).map(function (w) { return "<li>" + w + "</li>"; }).join("") +
      (found.length > 120 ? "<li>and " + (found.length - 120).toLocaleString("en") + " more</li>" : "");
  }
  $("wf").addEventListener("submit", function (e) { e.preventDefault(); });
  $("wf").addEventListener("input", function (e) {
    filter();
    var i = tiles.indexOf(e.target);
    if (i >= 0 && i < 4 && e.target.value) tiles[i + 1].focus();
  });
  filter();

  /* ---- Family tree: drawn from the shape of the real archive ---- */
  var P = window.PARENTS, kids = P.map(function () { return []; }), gen = [], X = [], next = 0;
  P.forEach(function (p, i) { gen[i] = p < 0 ? 1 : gen[p] + 1; if (p >= 0) kids[p].push(i); });
  (function place(i) {
    if (!kids[i].length) { X[i] = next++; return; }
    kids[i].forEach(place);
    X[i] = (X[kids[i][0]] + X[kids[i][kids[i].length - 1]]) / 2;
  })(0);
  var deep = Math.max.apply(null, gen);
  var under = P.map(function () { return 1; });
  for (var k = P.length - 1; k > 0; k--) under[P[k]] += under[k];
  var grown = false;
  function drawTree() {
    var box = $("tree"), w = box.clientWidth, h = innerWidth <= 800 ? 460 : Math.max(420, Math.min(innerHeight * 0.78, 700));
    var px = function (i) { return (14 + X[i] / Math.max(1, next - 1) * (w - 28)).toFixed(1); };
    var py = function (i) { return h - 8 - (gen[i] - 1) / (deep - 1) * (h - 20); };
    box.innerHTML = '<svg viewBox="0 0 ' + w + " " + h + '" height="' + h + '" role="img" aria-label="A branching tree of ' + P.length + ' people"' + (grown ? ' class="grown"' : "") + ">" +
      P.map(function (p, i) {
        if (p < 0) return "";
        var m = ((py(p) + py(i)) / 2).toFixed(1);
        return '<path pathLength="1" style="--g:' + gen[i] + '" stroke-width="' + (1.4 + Math.sqrt(under[i]) * 0.75).toFixed(1) +
          '" d="M' + px(p) + " " + py(p).toFixed(1) + "C" + px(p) + " " + m + " " + px(i) + " " + m + " " + px(i) + " " + py(i).toFixed(1) + '"/>';
      }).join("") +
      P.map(function (p, i) {
        return '<circle style="--g:' + gen[i] + '" cx="' + px(i) + '" cy="' + py(i).toFixed(1) + '" r="' + (kids[i].length ? 2.6 : 4.6) + '"/>';
      }).join("") + "</svg>";
  }
  drawTree();
  $("tree-note").textContent = P.length + " people across " + deep + " generations, drawn from the archive’s own data";
  onSight($("tree"), function () { grown = true; $("tree").firstChild.classList.add("grown"); });
  var lastWidth = innerWidth;
  addEventListener("resize", function () { if (innerWidth !== lastWidth) { lastWidth = innerWidth; drawTree(); } });

  /* ---- Footsteps: a line of prints crossing the sand ---- */
  (function () {
    var out = "", n = 10;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1), x = 60 + t * 480, y = 400 - t * 330 + Math.sin(t * 6) * 34;
      var ang = Math.atan2(-330 + Math.cos(t * 6) * 204, 480), s = i % 2 ? 1 : -1;
      var ox = x - Math.sin(ang) * 24 * s, oy = y + Math.cos(ang) * 24 * s;
      out += '<g style="--n:' + i + '"><g style="opacity:1;animation:none" transform="translate(' + ox.toFixed(1) + " " + oy.toFixed(1) + ") rotate(" + (ang * 57.3 + 90).toFixed(1) + ") scale(" + 0.95 * s + ' .95)">' +
        '<path d="M-6-22C4-26 14-18 13-5C12 6 7 10 8 20C9 32 3 37-3 37C-10 37-13 30-11 20C-9 8-16 2-15-8C-14-16-12-20-6-22Z"/>' +
        '<ellipse cx="-11" cy="-31" rx="5.4" ry="6.6"/><circle cx="-1" cy="-33" r="4.2"/><circle cx="6.5" cy="-30" r="3.6"/><circle cx="12.5" cy="-25" r="3.1"/><circle cx="16.5" cy="-18" r="2.6"/></g></g>';
    }
    $("prints").innerHTML = '<svg viewBox="0 0 600 460" fill="#17566c">' + out + "</svg>";
    onSight($("prints"), function () { $("prints").parentNode.classList.add("walk"); });
  })();

  /* ---- email, only if set above ---- */
  if (EMAIL) {
    $("mail-link").textContent = EMAIL;
    $("mail-link").href = "mailto:" + EMAIL;
    $("mail").hidden = false;
    $("copy").addEventListener("click", function () {
      var b = this, done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = "Copy"; }, 2000); };
      if (!navigator.clipboard) { done("Select it"); return; }
      navigator.clipboard.writeText(EMAIL).then(function () { done("Copied"); }, function () { done("Select it"); });
    });
  }

  /* ---- pause motion ---- */
  var btn = $("motion");
  function label() {
    var on = !window.Scene || window.Scene.isPlaying();
    btn.textContent = on ? "Pause motion" : "Play motion";
    document.documentElement.classList.toggle("paused", !on);
  }
  btn.addEventListener("click", function () { if (window.Scene) window.Scene.play(!window.Scene.isPlaying()); label(); });
  label();
})();
