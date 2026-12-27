/* Ask my profile: a small, real NLP search. Tokenise -> stem -> TF-IDF vectors -> cosine similarity. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  /* Each entry: [answer shown, extra words people may use when asking about it] */
  var FACTS = [
    ["I’m a backend software engineer at Walton Hi-Tech Industries PLC. in Bangladesh, with 4+ years of experience.", "who job work company current role employer long year where"],
    ["At Walton I build internal platforms for production tracking, reporting and process automation across manufacturing.", "what do daily task responsibility project system enterprise factory build"],
    ["My core technologies are PHP, Node.js, Go, JavaScript, relational databases, REST APIs and Docker.", "stack skill language tech tool go go golang node js rdbms"],
    ["I work with MySQL and other relational databases, and I optimise complex queries for reporting.", "sql database query rdbms data performance slow"],
    ["I know Laravel well. My project Footsteps is a complete blog built with PHP, Laravel and MySQL.", "framework php web site"],
    ["On the front end I have worked with JavaScript, React, Vue and Bootstrap.", "frontend ui interface css html web browser"],
    ["I’m learning Redis, RabbitMQ, BullMQ and distributed backend architecture using Go.", "now new queue cache message currently next"],
    ["I’m doing an MSc in Computer Science at Jahangirnagar University, since September 2023.", "master degree education study study student university ms postgraduate"],
    ["I finished my BSc in Computer Science and Engineering at Daffodil International University in 2021.", "bachelor degree education study university graduate diu bs"],
    ["In my AI course I worked in a group on predicting the chance of major diseases using machine learning.", "ml artificial intelligence health model predict learn"],
    ["I focus on AI-driven digital transformation: using AI to automate business processes.", "artificial intelligence automation llm nlp ml agent"],
    ["I design scalable systems and high-performance APIs for data-intensive applications.", "system design architecture scale api rest microservice backend"],
    ["I took part in the ICPC Asia Dhaka Regional preliminary round in 2019 and 2020, with team DIU_bugsQUAD.", "contest competition programming algorithm problem solving compete acm"],
    ["Word-Filter is a Node.js console app I made, inspired by Wordle. You can play with it further down this page.", "game word project node"],
    ["Away from the keyboard I love nature photography. My photos are on Flickr.", "hobby free time interest fun photo camera"],
    ["The quickest way to reach me is Telegram or LinkedIn. The links are at the end of this page.", "contact hire message email mail talk reach phone call"]
  ];
  var STOP = " a an the is are was were be been am i im ive me my mine you your yours he his do does did doing have has had can could will would should to of in on at for with and or but it its this that these those as by from about into how so if any some tell there up what which when where know use used using good great best please hi hello hasibur rahman ".split(" ");

  function stem(w) {
    w = w.replace(/(ations|ation)$/, "ate").replace(/ies$/, "y");
    if (w.length > 4) w = w.replace(/(ing|ers|er|ed|es)$/, "");
    if (w.length > 3) w = w.replace(/([^s])s$/, "$1").replace(/e$/, "");
    return w.replace(/([^aeiousl])\1$/, "$1");
  }
  function tokens(text) {
    return text.toLowerCase().replace(/node\.?js/g, "node").replace(/[’']/g, "").split(/[^a-z0-9+#]+/)
      .filter(function (w) { return w && STOP.indexOf(w) < 0; })
      .map(function (w) { return { word: w, stem: stem(w) }; });
  }

  var docs = FACTS.map(function (f) {
    var tf = {};
    tokens(f[0]).forEach(function (t) { tf[t.stem] = (tf[t.stem] || 0) + 1; });
    tokens(f[1]).forEach(function (t) { tf[t.stem] = (tf[t.stem] || 0) + 0.8; });
    return tf;
  });
  var df = {};
  docs.forEach(function (d) { Object.keys(d).forEach(function (s) { df[s] = (df[s] || 0) + 1; }); });
  function idf(s) { return df[s] ? Math.log(1 + docs.length / df[s]) : 0; }
  function size(v) { return Math.sqrt(Object.keys(v).reduce(function (n, s) { return n + v[s] * v[s]; }, 0)) || 1; }
  var vectors = docs.map(function (d) {
    var v = {};
    Object.keys(d).forEach(function (s) { v[s] = d[s] * idf(s); });
    var n = Math.pow(size(v), 0.6);
    return { v: v, n: n };
  });

  function ask(text) {
    var ts = tokens(text), q = {};
    ts.forEach(function (t) { q[t.stem] = idf(t.stem); });
    var ranked = vectors.map(function (d, i) {
      var dot = 0;
      Object.keys(q).forEach(function (s) { dot += q[s] * (d.v[s] || 0); });
      return { i: i, score: dot / d.n / size(q) };
    }).sort(function (a, b) { return b.score - a.score; });
    var best = ranked[0], hit = best.score > 0;

    var strip = $("ask-tokens"), top = Math.max.apply(null, ts.map(function (t) { return q[t.stem]; }).concat(0.01));
    strip.textContent = "";
    ts.slice(0, 12).forEach(function (t) {
      var el = document.createElement("span"), weight = q[t.stem] / top, used = hit && vectors[best.i].v[t.stem];
      el.textContent = t.word;
      el.style.setProperty("--w", weight.toFixed(2));
      if (used) el.className = "used";
      strip.appendChild(el);
    });
    $("ask-answer").textContent = hit ? FACTS[best.i][0] : text.trim() ? "I can’t find that in my profile. Message me on Telegram and I’ll tell you myself." : "Type a question to begin.";
  }

  $("ask").addEventListener("submit", function (e) { e.preventDefault(); ask($("ask-q").value); });
  $("ask-q").addEventListener("input", function () { ask(this.value); });
  $("ask-tries").addEventListener("click", function (e) {
    if (e.target.tagName !== "BUTTON") return;
    $("ask-q").value = e.target.textContent; ask(e.target.textContent);
  });
  ask($("ask-q").value);
  window.askProfile = function (t) { ask(t); return $("ask-answer").textContent; };
})();
