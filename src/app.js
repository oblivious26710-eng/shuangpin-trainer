(function () {
  'use strict';
  var D = window.DATA;
  var LS = 'sp_xiaohe_v1';
  var app = document.getElementById('app');

  /* ---------------- 状态 ---------------- */
  var S = (function () {
    var p = {};
    try { p = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { p = {}; }
    return {
      best: p.best || {},
      passed: p.passed || {},
      settings: Object.assign({ hint: true, labels: true, sound: false }, p.settings || {}),
      totalChars: p.totalChars || 0,
      totalMs: p.totalMs || 0,
      testBest: p.testBest || 0
    };
  })();
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }

  var LEVELS = {};
  D.levels.forEach(function (l) { LEVELS[l.id] = l; });
  var ORDER = D.levels.map(function (l) { return l.id; });
  var GROUPS = [
    { t: '阶段一 · 键位入门', ids: ['s1', 's2', 's3', 's4', 's5', 's6', 's7'] },
    { t: '阶段二 · 零声母', ids: ['z1'] },
    { t: '阶段三 · 真实输入', ids: ['d1', 'd2', 'd3'] },
    { t: '阶段四 · 长文连贯', ids: ['d4', 'd5', 'd6'] },
    { t: '阶段五 · 限时测试', ids: ['test'] }
  ];
  function passedCount() { return Object.keys(S.passed).length; }
  function unlocked(id) {
    if (id === 'test') return passedCount() >= 3;
    var i = ORDER.indexOf(id);
    if (i <= 0) return true;
    return !!S.passed[ORDER[i - 1]];
  }
  function nextLevel(id) {
    var i = ORDER.indexOf(id);
    return i >= 0 && i < ORDER.length - 1 ? ORDER[i + 1] : null;
  }

  /* ---------------- 键位元信息 ---------------- */
  var KEYMAP = {};
  D.finalsChart.forEach(function (x) {
    var m = KEYMAP[x.k] || (KEYMAP[x.k] = { finals: [], init: '' });
    m.finals.push(x.f);
  });
  KEYMAP.v.init = 'zh'; KEYMAP.i.init = 'ch'; KEYMAP.u.init = 'sh';
  var INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
  function splitPy(py) {
    for (var i = 0; i < INITIALS.length; i++) {
      if (py.indexOf(INITIALS[i]) === 0) return { ini: INITIALS[i], fin: py.slice(INITIALS[i].length) || py };
    }
    return { ini: '', fin: py };
  }
  function keyLabel(k) {
    var e = KEYMAP[k]; if (!e) return '';
    var parts = [];
    if (e.init) parts.push(e.init);
    var fs = e.finals.filter(function (f) { return f !== k; });
    if (fs.length) parts.push(fs.join('·'));
    return parts.join(' ');
  }
  var KEYGROUPS = {};
  Object.keys(KEYMAP).forEach(function (k) {
    var e = KEYMAP[k], f = e.finals[0];
    if (e.init) KEYGROUPS[k] = 'dup';
    else if ('aoeiuv'.indexOf(f) >= 0) KEYGROUPS[k] = 'single';
    else if (/ng$/.test(f) || /^(an|en|in|un)$/.test(f)) KEYGROUPS[k] = 'nasal';
    else if (/^(ia|ua|ian|iao|iang|uang)$/.test(f)) KEYGROUPS[k] = 'long';
    else KEYGROUPS[k] = 'dup';
  });

  /* ---------------- 音效 ---------------- */
  var AC = null;
  function beep(freq, dur, type) {
    if (!S.settings.sound) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.value = 0.05;
      o.connect(g); g.connect(AC.destination);
      var t = AC.currentTime;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur);
    } catch (e) {}
  }

  /* ---------------- 工具 ---------------- */
  function h(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var toastT = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 1400);
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var bestSpeed = 0;
    Object.keys(S.best).forEach(function (k) { bestSpeed = Math.max(bestSpeed, S.best[k].speed || 0); });
    bestSpeed = Math.max(bestSpeed, S.testBest || 0);
    var html = '<div class="screen"><div class="bar"><h1>双拼练习<em>小鹤</em></h1><div class="sp"></div>' +
      '<button class="iconbtn" data-go="settings">⚙</button></div><div class="scroll">' +
      '<div class="overview">' +
      '<div class="ov"><b>' + S.totalChars + '</b><span>累计练字</span></div>' +
      '<div class="ov"><b>' + Math.round(bestSpeed) + '</b><span>最佳字/分</span></div>' +
      '<div class="ov"><b>' + (passedCount() + (S.testBest > 0 ? 1 : 0)) + '<span style="font-size:12px;color:#526074">/' + (D.levels.length + 1) + '</span></b><span>已通关</span></div>' +
      '</div>';

    GROUPS.forEach(function (g) {
      html += '<div class="group"><div class="ghead"><i>·</i>' + g.t + '</div>';
      g.ids.forEach(function (id) {
        if (id === 'test') {
          var lk = !unlocked('test');
          html += '<div class="lv' + (lk ? ' locked' : '') + '" data-lv="test">' +
            '<div class="num">✦</div><div class="mid"><div class="t">60 秒限时测试</div>' +
            '<div class="d">' + (lk ? '通关 3 关后解锁' : (S.testBest ? '最快 ' + Math.round(S.testBest) + ' 字/分 · 再破纪录' : '看看你现在多快')) + '</div></div>' +
            '<div class="badge">' + (lk ? '🔒' : (S.testBest ? '★ 已测' : '开始')) + '</div></div>';
          return;
        }
        var lv = LEVELS[id], b = S.best[id], lk2 = !unlocked(id);
        var stars = '';
        for (var i = 0; i < 3; i++) stars += '<span class="' + (b && b.stars > i ? '' : 'off') + '">★</span>';
        html += '<div class="lv' + (lk2 ? ' locked' : '') + (b ? ' done' : '') + '" data-lv="' + id + '">' +
          '<div class="num">' + (lk2 ? '🔒' : lv.index) + '</div>' +
          '<div class="mid"><div class="t">' + h(lv.title) + '</div><div class="d">' + h(lv.desc) + '</div></div>' +
          '<div class="stars">' + (lk2 ? '' : stars) + '</div></div>';
      });
      html += '</div>';
    });

    html += '<div class="tools">' +
      '<button class="tool" data-go="chart"><b>键位图</b><span>26 键韵母分布</span></button>' +
      '<button class="tool" data-go="guide"><b>方法与口诀</b><span>3 分钟看懂双拼</span></button>' +
      '</div><div style="height:8px"></div></div></div>';
    app.innerHTML = html;
    app.querySelectorAll('[data-lv]').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-lv');
        if (!unlocked(id)) { toast('先通关上一关'); return; }
        startLevel(id);
      });
    });
    app.querySelectorAll('[data-go]').forEach(function (el) {
      el.addEventListener('click', function () { go(el.getAttribute('data-go')); });
    });
  }

  function go(name) {
    if (name === 'home') renderHome();
    else if (name === 'chart') renderChart();
    else if (name === 'guide') renderGuide();
    else if (name === 'settings') renderSettings();
  }

  /* ---------------- 练习 ---------------- */
  var P = null, tickT = null;

  function randPool(pool, n, avoidRepeat) {
    var out = [], last = '';
    for (var i = 0; i < n; i++) {
      var u;
      var guard = 0;
      do { u = pool[Math.floor(Math.random() * pool.length)]; guard++; }
      while (avoidRepeat && u.code === last && guard < 30 && pool.length > 1);
      last = u.code;
      out.push(avoidRepeat ? { ch: u.ch, py: u.py, code: u.code } : u);
    }
    return out;
  }

  function startLevel(id) {
    var lv = LEVELS[id];
    var isTest = id === 'test';
    P = {
      id: id, title: isTest ? '60 秒测试' : lv.title, desc: isTest ? '时间到自动结算' : lv.desc,
      test: isTest,
      items: isTest ? randPool(D.testPool, 400, true) : lv.items.map(function (u) { return u; }),
      idx: 0, pos: 0,
      correctKeys: 0, errors: 0, totalKeys: 0,
      combo: 0, maxCombo: 0, charCount: 0,
      flow: !!lv.flow, raw: lv.raw || null, spans: null, lastIdx: null,
      startedAt: null, endAt: null, wrongKeys: {},
      timeLeft: isTest ? 60 : 0, done: false, locked: false
    };
    renderPractice();
  }

  function keyboardHTML() {
    var rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    var out = '<div class="kb" id="kb">';
    rows.forEach(function (r, ri) {
      out += '<div class="krow r' + (ri + 1) + '">';
      for (var i = 0; i < r.length; i++) {
        var k = r[i], lb = S.settings.labels ? keyLabel(k) : '';
        out += '<div class="k" data-k="' + k + '"><span>' + k + '</span>' +
          (lb ? '<small>' + h(lb) + '</small>' : '') + '</div>';
      }
      out += '</div>';
    });
    return out + '</div>';
  }

  function renderPractice() {
    var isTest = P.test;
    var stats = isTest
      ? '<div class="stat"><b id="st-time" class="p-testtime">60</b><span>秒</span></div>' +
        '<div class="stat"><b id="st-speed">0</b><span>字/分</span></div>' +
        '<div class="stat"><b id="st-acc">100%</b><span>正确率</span></div>'
      : '<div class="stat"><b id="st-speed">0</b><span>字/分</span></div>' +
        '<div class="stat"><b id="st-acc">100%</b><span>正确率</span></div>' +
        '<div class="stat"><b id="st-combo">0</b><span>连击</span></div>';

    app.innerHTML =
      '<div class="screen"><div class="p-top">' +
      '<button class="iconbtn" id="quit">←</button>' +
      '<div class="name">' + h(P.title) + '</div>' +
      '<div class="cnt" id="cnt"></div>' +
      '<button class="iconbtn" id="hintbtn" style="font-size:11px;width:auto;padding:0 8px;' +
      (S.settings.hint ? 'color:#5b9dff;border-color:#2c4a78' : '') + '">提示' + (S.settings.hint ? '·开' : '·关') + '</button>' +
      '</div>' +
      '<div class="p-bar"><i id="pg"></i></div>' +
      '<div class="p-stats">' + stats + '</div>' +
      '<div class="p-stage' + (P.flow ? ' flow' : '') + '">' +
      (P.flow ? '<div class="passage" id="passage"></div>' : '') +
      '<div class="py" id="py"></div>' +
      (P.flow ? '' : '<div class="char" id="char"></div>') +
      '<div class="slots"><div class="slot" id="s0"></div><div class="slot" id="s1"></div></div>' +
      (P.flow ? '' : '<div class="upcoming" id="upc"></div>') +
      '<div class="tip" id="tip">' + h(P.desc) + '</div>' +
      '</div>' + keyboardHTML() + '</div>';

    P.el = {
      cnt: document.getElementById('cnt'), pg: document.getElementById('pg'),
      speed: document.getElementById('st-speed'), acc: document.getElementById('st-acc'),
      combo: document.getElementById('st-combo'), time: document.getElementById('st-time'),
      py: document.getElementById('py'), char: document.getElementById('char'),
      s0: document.getElementById('s0'), s1: document.getElementById('s1'),
      upc: document.getElementById('upc'), tip: document.getElementById('tip'),
      passage: document.getElementById('passage'),
      kb: document.getElementById('kb')
    };
    if (P.flow) buildPassage();

    document.getElementById('quit').addEventListener('click', function () {
      if (P.startedAt && !P.done) { if (!confirm('退出这一关？本轮成绩不会保存。')) return; }
      stopTick(); renderHome();
    });
    document.getElementById('hintbtn').addEventListener('click', function () {
      S.settings.hint = !S.settings.hint; save(); renderPractice(); updateP();
    });
    P.el.kb.addEventListener('pointerdown', function (e) {
      var k = e.target.closest('.k');
      if (!k) return;
      e.preventDefault();
      press(k.getAttribute('data-k'));
    });

    updateP();
    startTick();
  }

  function curUnit() { return P.items[P.idx]; }

  // 把整段原文铺成带索引的文本流：汉字 span 按 unit 顺序编号，标点原样显示
  function buildPassage() {
    var box = P.el.passage; if (!box) return;
    var spans = [], ui = 0, html = '';
    var raw = P.raw || [];
    for (var si = 0; si < raw.length; si++) {
      var line = raw[si];
      for (var ci = 0; ci < line.length; ci++) {
        var ch = line[ci];
        if (/[\u4e00-\u9fa5]/.test(ch)) {
          html += '<span class="c" data-i="' + ui + '">' + h(ch) + '</span>';
          ui++;
        } else {
          html += '<span class="punct">' + h(ch) + '</span>';
        }
      }
      if (si < raw.length - 1) html += '<span class="gap"> </span>';
    }
    box.innerHTML = html;
    var all = box.querySelectorAll('.c');
    for (var i = 0; i < all.length; i++) spans[i] = all[i];
    P.spans = spans;
    P.lastIdx = null;
    box.scrollTop = 0;
  }

  function ensureVisible(el) {
    var box = P.el.passage; if (!box || !el) return;
    var top = el.offsetTop, hgt = el.offsetHeight;
    var st = box.scrollTop, ch = box.clientHeight;
    if (top < st + 6) box.scrollTop = Math.max(0, top - 10);
    else if (top + hgt > st + ch - 6) box.scrollTop = top + hgt - ch + 10;
  }

  function updateP() {
    var el = P.el; if (!el) return;
    var u = curUnit();
    if (!u) { if (el.char) el.char.textContent = ''; return; }
    var hint = S.settings.hint;
    var sp = splitPy(u.py);

    if (!P.flow) {
      el.char.textContent = u.ch || u.py;
      el.char.style.fontFamily = u.ch ? '' : 'ui-monospace,Menlo,monospace';
      el.char.style.fontSize = u.ch ? '' : 'clamp(40px,13vw,66px)';
      el.py.textContent = u.ch ? (hint && sp.ini ? sp.ini + ' + ' + sp.fin : u.py) : '';
      el.py.style.visibility = u.ch ? 'visible' : 'hidden';
    } else {
      el.py.textContent = hint ? (sp.ini ? sp.ini + ' + ' + sp.fin : sp.fin) : u.py;
      el.py.style.visibility = 'visible';
      if (P.spans) {
        if (P.lastIdx === null) {
          P.spans[0].className = 'c cur';
          P.lastIdx = 0;
        } else if (P.lastIdx !== P.idx) {
          if (P.spans[P.lastIdx]) P.spans[P.lastIdx].className = 'c done';
          if (P.spans[P.idx]) { P.spans[P.idx].className = 'c cur'; ensureVisible(P.spans[P.idx]); }
          P.lastIdx = P.idx;
        }
      }
    }

    for (var i = 0; i < 2; i++) {
      var s = el['s' + i];
      s.className = 'slot';
      if (i < P.pos) { s.textContent = u.code[i]; s.className = 'slot done'; }
      else if (i === P.pos) { s.textContent = hint ? u.code[i] : '·'; s.className = 'slot cur' + (hint ? ' hint' : ''); }
      else { s.textContent = hint ? u.code[i] : '·'; if (hint) s.className = 'slot hint'; }
    }

    // 键盘高亮
    var keys = el.kb.querySelectorAll('.k');
    keys.forEach(function (k) { k.classList.remove('target'); });
    if (hint) {
      var tk = el.kb.querySelector('.k[data-k="' + u.code[P.pos] + '"]');
      if (tk) tk.classList.add('target');
    }

    // 待打内容 / 上下文
    if (!P.flow) {
      var up = '', n = Math.min(P.idx + 9, P.items.length);
      for (var j = P.idx + 1; j < n; j++) {
        var t = P.items[j].ch || P.items[j].py;
        up += '<span class="up n' + Math.min(3, j - P.idx) + '">' + h(t) + '</span>';
      }
      el.upc.innerHTML = up;
    }

    el.cnt.textContent = P.test ? P.charCount + ' 字' : (P.idx + 1) + '/' + P.items.length;
    el.tip.textContent = P.startedAt
      ? (hint ? (u.ch ? u.py + ' · ' + sp.ini + '+' + sp.fin + ' → ' + u.code.toUpperCase() : '韵母 ' + sp.fin + ' → ' + u.code[1].toUpperCase()) : '正确优先，别抢速度')
      : P.desc;
    el.pg.style.width = P.test
      ? ((60 - P.timeLeft) / 60 * 100) + '%'
      : (P.idx / P.items.length * 100) + '%';
    updateStats();
  }

  function updateStats() {
    var el = P.el; if (!el) return;
    var elapsed = P.startedAt ? ((P.endAt || Date.now()) - P.startedAt) : 0;
    var mins = elapsed / 60000;
    var sp = mins > 0.008 ? P.charCount / mins : 0;
    var acc = P.totalKeys ? P.correctKeys / P.totalKeys * 100 : 100;
    if (el.speed) el.speed.textContent = Math.round(sp);
    if (el.acc) el.acc.textContent = (P.totalKeys ? acc.toFixed(0) : 100) + '%';
    if (el.combo) { el.combo.textContent = P.combo; el.combo.style.color = P.combo >= 10 ? '#4be08b' : ''; }
    if (el.time) el.time.textContent = Math.max(0, Math.ceil(P.timeLeft));
  }

  function startTick() {
    stopTick();
    tickT = setInterval(function () {
      if (!P || P.done) return;
      if (P.test && P.startedAt) {
        P.timeLeft = 60 - (Date.now() - P.startedAt) / 1000;
        if (P.timeLeft <= 0) { finish(); return; }
      }
      updateStats();
    }, 200);
  }
  function stopTick() { if (tickT) { clearInterval(tickT); tickT = null; } }

  function flash(k, ok) {
    var el = P.el.kb.querySelector('.k[data-k="' + k + '"]');
    if (!el) return;
    el.classList.add(ok ? 'ok' : 'bad');
    setTimeout(function () { el.classList.remove('ok', 'bad'); }, 120);
  }

  function press(k) {
    if (!P || P.done || !k) return;
    var u = curUnit(); if (!u) return;
    if (!P.startedAt) { P.startedAt = Date.now(); }
    var exp = u.code[P.pos];
    P.totalKeys++;
    if (k === exp) {
      P.correctKeys++;
      P.combo++; if (P.combo > P.maxCombo) P.maxCombo = P.combo;
      P.pos++;
      flash(k, true);
      beep(880, 0.05, 'sine');
      if (P.pos >= 2) {
        P.pos = 0; P.charCount++;
        P.idx++;
        if (!P.test && P.idx >= P.items.length) { finish(); return; }
        if (P.test && P.idx > P.items.length - 50) {
          // 补充题库，保持领先
          P.items = P.items.concat(randPool(D.testPool, 200, true));
        }
      }
    } else {
      P.errors++; P.combo = 0;
      P.wrongKeys[k] = (P.wrongKeys[k] || 0) + 1;
      flash(k, false);
      beep(180, 0.09, 'square');
      var s = P.el['s' + P.pos];
      s.className = 'slot bad';
      var curSpan = P.flow && P.spans ? P.spans[P.idx] : null;
      if (curSpan) curSpan.className = 'c cur bad';
      else if (P.el.char) { P.el.char.classList.add('flashbad'); }
      setTimeout(function () {
        if (P.el.char) P.el.char.classList.remove('flashbad');
        if (curSpan) curSpan.className = 'c cur';
        if (!P.done) { P.el['s' + P.pos].className = 'slot cur' + (S.settings.hint ? ' hint' : ''); }
      }, 240);
    }
    updateP();
  }

  /* ---------------- 结算 ---------------- */
  function finish() {
    if (P.done) return;
    P.done = true;
    P.endAt = Date.now();
    stopTick();
    var elapsed = P.startedAt ? Math.max(1000, P.endAt - P.startedAt) : 0;
    var mins = elapsed / 60000;
    var speed = mins > 0 ? P.charCount / mins : 0;
    var acc = P.totalKeys ? P.correctKeys / P.totalKeys * 100 : 0;

    var stars = 0, passed = acc >= 85;
    if (!P.test) {
      if (acc >= 97 && speed >= 30) stars = 3;
      else if (acc >= 92 && speed >= 18) stars = 2;
      else if (P.charCount > 0) stars = 1;
      if (passed && (!S.best[P.id] || S.best[P.id].stars < stars)) {
        S.best[P.id] = { stars: Math.max(stars, S.best[P.id] ? S.best[P.id].stars : 0), speed: Math.round(speed), acc: Math.round(acc) };
      } else if (passed && S.best[P.id]) {
        S.best[P.id].speed = Math.max(S.best[P.id].speed, Math.round(speed));
      }
      if (passed) S.passed[P.id] = true;
    } else {
      S.testBest = Math.max(S.testBest, Math.round(speed));
    }
    S.totalChars += P.charCount;
    S.totalMs += elapsed;
    save();

    var wrongs = Object.keys(P.wrongKeys).map(function (k) { return [k, P.wrongKeys[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4);

    var starsHTML = '';
    for (var i = 0; i < 3; i++) starsHTML += '<span class="' + (i < stars ? '' : 'off') + '">★</span>';

    var verdict = P.test
      ? '<div class="verdict ok">' + (Math.round(speed) >= S.testBest ? '新的个人纪录！' : '继续练，纪录是 ' + Math.round(S.testBest) + ' 字/分') + '</div>'
      : (passed
        ? '<div class="verdict ok">通关 · 正确率 ' + acc.toFixed(0) + '%，' + (stars === 3 ? '速度也达标，漂亮' : '可以进入下一关了') + '</div>'
        : '<div class="verdict no">正确率 ' + acc.toFixed(0) + '%，不到 85% · 这几组键再练一轮</div>');

    var wrongHTML = '';
    if (wrongs.length) {
      wrongHTML = '<div class="wrongs"><div class="h">易错键</div>';
      wrongs.forEach(function (w) {
        wrongHTML += '<div class="wk"><div class="kk">' + w[0].toUpperCase() + '</div>' +
          '<div class="mm">该键上：' + (keyLabel(w[0]) || '单韵母') + '</div>' +
          '<div style="color:#ff8296">' + w[1] + ' 次</div></div>';
      });
      wrongHTML += '</div>';
    }

    var nx = P.test ? null : nextLevel(P.id);
    var acts = '<div class="actions"><button class="btn" data-act="again">再练一次</button>' +
      (passed && nx && unlocked(nx) ? '<button class="btn primary" data-act="next">下一关 →</button>'
        : '<button class="btn primary" data-act="home">返回课程</button>') + '</div>';

    app.innerHTML = '<div class="screen"><div class="bar"><div class="sp"></div>' +
      '<button class="iconbtn" data-act="home" style="font-size:13px;width:auto;padding:0 10px">完成</button></div>' +
      '<div class="res"><div class="ttl">' + h(P.title) + ' · 本轮成绩</div>' +
      (P.test ? '' : '<div class="stars">' + starsHTML + '</div>') +
      '<div class="grid2">' +
      '<div class="mcard"><b>' + Math.round(speed) + '</b><span>字 / 分</span></div>' +
      '<div class="mcard"><b>' + acc.toFixed(0) + '%</b><span>正确率</span></div>' +
      '<div class="mcard"><b>' + P.charCount + '</b><span>完成字数</span></div>' +
      '<div class="mcard"><b>' + (elapsed / 1000).toFixed(1) + 's</b><span>用时</span></div>' +
      '</div>' + verdict + wrongHTML +
      '<div class="lockhint" style="padding:8px 0 0">' + (P.test ? '' : '三星标准：正确率 ≥97% 且 ≥30 字/分') + '</div>' +
      acts + '</div></div>';

    app.querySelectorAll('[data-act]').forEach(function (el) {
      el.addEventListener('click', function () {
        var a = el.getAttribute('data-act');
        if (a === 'again') startLevel(P.id);
        else if (a === 'next') startLevel(nx);
        else renderHome();
      });
    });
  }

  /* ---------------- 键位图 ---------------- */
  function renderChart() {
    var rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
    var kb = '<div class="chartcard ckb">';
    rows.forEach(function (r, ri) {
      kb += '<div class="krow r' + (ri + 1) + '">';
      for (var i = 0; i < r.length; i++) {
        var k = r[i], e = KEYMAP[k] || { finals: [], init: '' };
        var label = keyLabel(k);
        kb += '<div class="ck g-' + (KEYGROUPS[k] || 'dup') + '">' +
          '<div class="L">' + k.toUpperCase() + '</div>' +
          (label ? '<div class="F">' + h(label) + '</div>' : '<div class="F" style="color:#4a5768">—</div>') +
          '</div>';
      }
      kb += '</div>';
    });
    kb += '</div>';

    var finals = D.finalsChart.slice().sort(function (a, b) { return a.k.localeCompare(b.k); });
    var tbl = '<div class="chartcard"><table class="ft">';
    for (var i = 0; i < finals.length; i += 3) {
      tbl += '<tr>';
      for (var j = 0; j < 3; j++) {
        var x = finals[i + j];
        if (!x) { tbl += '<td></td><td></td>'; continue; }
        tbl += '<td>' + h(x.f) + '</td><td class="k">' + x.k.toUpperCase() + '</td>';
      }
      tbl += '</tr>';
    }
    tbl += '</table></div>';

    app.innerHTML = '<div class="screen"><div class="bar"><button class="iconbtn" data-go="home">←</button>' +
      '<h1 style="font-size:17px">小鹤键位图</h1></div><div class="scroll">' +
      '<div class="legend">' +
      '<span><i style="background:#26503a"></i>单韵母</span>' +
      '<span><i style="background:#2b3a54"></i>复韵母 / 特殊声母</span>' +
      '<span><i style="background:#3d2c4d"></i>鼻韵母</span>' +
      '<span><i style="background:#4a3c22"></i>长韵母</span></div>' +
      kb +
      '<div class="doc" style="font-size:13px;color:#8b97a8;margin:0 4px 12px">' +
      '第一键是声母（<span class="kbd">V</span>=zh <span class="kbd">I</span>=ch <span class="kbd">U</span>=sh），第二键是韵母。每个音节永远两键。</div>' +
      '<div class="ghead"><i>·</i>韵母 → 键位对照</div>' + tbl +
      '<div class="tools"><button class="tool" data-go="guide"><b>看记忆方法</b><span>分组 + 练习顺序</span></button>' +
      '<button class="tool" data-go="home"><b>回课程</b><span>开始练</span></button></div>' +
      '<div style="height:10px"></div></div></div>';
    app.querySelectorAll('[data-go]').forEach(function (el) {
      el.addEventListener('click', function () { go(el.getAttribute('data-go')); });
    });
  }

  /* ---------------- 教程 ---------------- */
  function renderGuide() {
    app.innerHTML = '<div class="screen"><div class="bar"><button class="iconbtn" data-go="home">←</button>' +
      '<h1 style="font-size:17px">怎么练</h1></div><div class="scroll"><div class="doc">' +

      '<h3>双拼在干嘛</h3>' +
      '<p>全拼打「双拼」要敲 <code>shuang pin</code> 八个键；双拼把每个音节的韵母压成一键，所以永远是<b>声母一键 + 韵母一键</b>：双拼 = <code>ul pb</code>。</p>' +
      '<p>要记的东西只有一张表：26 个键各自代表哪个韵母。声母基本照原名，只有三个特殊：</p>' +
      '<p><span class="kbd">V</span>=zh　<span class="kbd">I</span>=ch　<span class="kbd">U</span>=sh。所以「是」= <code>ui</code>，「双」= <code>ul</code>。</p>' +

      '<h3>口诀（把键位串成句子）</h3>' +
      '<p>小鹤流传最广的记法是按键盘行念：</p>' +
      '<ul>' +
      '<li>上排：<b>Q</b>iu　<b>W</b>ei　<b>E</b>　<b>R</b>uan　<b>T</b>üe　<b>Y</b>un　<b>U</b>sh/u　<b>I</b>ch/i　<b>O</b>uo　<b>P</b>ie</li>' +
      '<li>中排：<b>A</b>　<b>S</b>ong　<b>D</b>ai　<b>F</b>en　<b>G</b>eng　<b>H</b>ang　<b>J</b>an　<b>K</b>ing　<b>L</b>iang</li>' +
      '<li>下排：<b>Z</b>ou　<b>X</b>ia　<b>C</b>ao　<b>V</b>zh/ui　<b>B</b>in　<b>N</b>iao　<b>M</b>ian</li>' +
      '</ul>' +
      '<p>别死背。按下面顺序练，每个韵母会在几十次重复里自然长到手上。</p>' +

      '<h3>练习顺序（照课程走就行）</h3>' +
      '<ul>' +
      '<li><b>1 声母热身</b>：只练 zh ch sh 和 z c s 的区分，先把第一键打稳。</li>' +
      '<li><b>2–6 韵母分区</b>：单韵母 → 复韵母 → 鼻韵母，一组七八个键，练到不看键盘图。</li>' +
      '<li><b>7 长韵母</b>：ia/ian/iao/iang/uan 这些，第二键位置要形成条件反射。</li>' +
      '<li><b>8 零声母</b>：啊 爱 安 昂 儿 这些没有声母的音节，规则见下。</li>' +
      '<li><b>9–10 单字与双字词</b>：真实汉字和词语，一次两键的节奏。</li>' +
      '<li><b>11–13 短句 → 长句 → 段落</b>：一句比一句长，最后整段打完。</li>' +
      '<li><b>14 测试</b>：60 秒看真实速度。</li>' +
      '</ul>' +

      '<h3>零声母规则</h3>' +
      '<p>没有声母时用「补齐两键」：单字母重复一次 <code>a→aa</code>；两字母照原样 <code>ai→ai</code>、<code>an→an</code>、<code>er→er</code>；三字母用首字母 + 韵母键 <code>ang→ah</code>、<code>eng→eg</code>。</p>' +

      '<h3>长句和段落怎么打</h3>' +
      '<p>从第 11 关开始，屏幕上不再只显示一个字，而是整段原文：<b>已打完的字变暗，当前字高亮，后面的字正常显示</b>，超过几行会自动滚动。眼睛跟着高亮走，不要回头看，也不要中途停下来校对。</p>' +
      '<p>卡住的时候允许慢，但尽量不要停：停顿会把节奏打断，而双拼的手感是靠连续输入养出来的。一段打完再看正确率，比逐字纠错有效。</p>' +

      '<h3>三条铁律</h3>' +
      '<ul>' +
      '<li><b>正确率优先。</b>错一个键就慢下来想一下它属于哪组，比盲目快打有效十倍。</li>' +
      '<li><b>别一直开提示。</b>提示会自动高亮目标键，前几关用它建立映射；到第 7 关以后点右上角关掉，逼自己回忆。</li>' +
      '<li><b>每天 10–15 分钟。</b>双拼是肌肉记忆，短时高频远胜周末突击两小时。</li>' +
      '</ul>' +
      '<div class="note">这个 App 用屏幕键盘判断你的按键，练的是「键位记忆」。等能盲打键位了，去手机输入法里把小鹤双拼打开，用真实键盘打微信、记笔记——那才是最终战场。</div>' +

      '<h3>三星标准</h3>' +
      '<p>正确率 ≥ 97% 且 ≥ 30 字/分。到 60 字/分，就已经比大多数全拼用户快了。</p>' +
      '</div><div style="height:20px"></div></div></div>';
    app.querySelectorAll('[data-go]').forEach(function (el) {
      el.addEventListener('click', function () { go(el.getAttribute('data-go')); });
    });
  }

  /* ---------------- 设置 ---------------- */
  function renderSettings() {
    var rows = [
      ['hint', '显示目标键', '练习时高亮正确的键，新手建议开'],
      ['labels', '键盘标注韵母', '每个键上小字显示它代表的韵母'],
      ['sound', '按键音效', '对了滴一声，错了低音']
    ];
    var html = '<div class="screen"><div class="bar"><button class="iconbtn" data-go="home">←</button>' +
      '<h1 style="font-size:17px">设置</h1></div><div class="scroll">';
    rows.forEach(function (r) {
      var on = S.settings[r[0]];
      html += '<div class="lv" data-set="' + r[0] + '"><div class="mid"><div class="t">' + r[1] + '</div>' +
        '<div class="d">' + r[2] + '</div></div>' +
        '<div class="badge" style="color:' + (on ? '#4be08b' : '#5f6d80') + '">' + (on ? '开' : '关') + '</div></div>';
    });
    html += '<div class="lv" data-clear="1"><div class="mid"><div class="t" style="color:#ff8296">清空进度</div>' +
      '<div class="d">所有星星、已练字数都会归零</div></div><div class="badge">›</div></div>';
    html += '<div class="doc" style="font-size:12.5px;color:#6d7c90;margin-top:18px;line-height:1.7">' +
      '方案：小鹤双拼（固定）。<br>数据只存在本机浏览器里，清缓存会丢进度。</div>';
    html += '</div></div>';
    app.innerHTML = html;
    app.querySelectorAll('[data-set]').forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.getAttribute('data-set');
        S.settings[k] = !S.settings[k]; save(); renderSettings();
      });
    });
    app.querySelector('[data-clear]').addEventListener('click', function () {
      if (!confirm('确定清空全部进度？')) return;
      S.best = {}; S.passed = {}; S.totalChars = 0; S.totalMs = 0; S.testBest = 0; save();
      toast('已清空'); renderHome();
    });
    app.querySelectorAll('[data-go]').forEach(function (el) {
      el.addEventListener('click', function () { go(el.getAttribute('data-go')); });
    });
  }

  /* ---------------- 物理键盘 ---------------- */
  document.addEventListener('keydown', function (e) {
    if (!P || P.done || !P.el) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (/^[a-z]$/.test(k)) { e.preventDefault(); press(k); }
  });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------- 启动 ---------------- */
  renderHome();
})();
