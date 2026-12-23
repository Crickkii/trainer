/* Тренажёр AI Systems Engineer.
   Вопросы берутся из bank.js (window.BANK_MD — текст заметки «Банк вопросов»).
   Прогресс хранится в браузере (localStorage). */
(function () {
  'use strict';

  // ================== 1. Разбор заметки «Банк вопросов» ==================

  function clean(s) {
    return String(s || '')
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, function (_, a, b) { return b || a; })
      .replace(/\*\*/g, '')
      .trim();
  }
  function stripEnd(s) { return clean(s).replace(/[.;]\s*$/, '').trim(); }

  function parseBank(md) {
    var lines = String(md || '').replace(/\r/g, '').split('\n');
    var blocks = [], ideas = [], block = null, q = null, inIdeas = false, lastField = null;
    var updated = (md.match(/^обновлено:\s*(.+)$/m) || [])[1] || '';

    lines.forEach(function (raw) {
      var line = raw.replace(/\s+$/, ''), m;

      if ((m = line.match(/^##\s+(.*)$/))) {
        q = null; lastField = null;
        if (/идеи для схем/i.test(m[1])) { inIdeas = true; block = null; return; }
        inIdeas = false;
        block = { title: clean(m[1]), questions: [] };
        blocks.push(block);
        return;
      }
      if (inIdeas) {
        if ((m = line.match(/^\s*[-*]\s+(.*)$/))) ideas.push(clean(m[1]));
        return;
      }
      if ((m = line.match(/^###\s+(.*)$/))) {
        if (!block) { block = { title: 'Без раздела', questions: [] }; blocks.push(block); }
        var h = m[1], mm = h.match(/^([ВB]\d+[а-яa-z]?)\.\s*(.*)$/i);
        q = { id: mm ? mm[1] : h.slice(0, 12), text: clean(mm ? mm[2] : h), block: block.title,
              rawType: '', diff: 1, mistake: null, options: [], answer: '', why: '', trap: '' };
        block.questions.push(q);
        lastField = null;
        return;
      }
      if (!q) return;
      if (/^---\s*$/.test(line)) { lastField = null; return; }

      if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
        var item = m[1], mo, mf;
        if (/\*\*Тип:\*\*/.test(item)) {
          q.rawType = clean((item.match(/\*\*Тип:\*\*\s*([^·]+)/) || [])[1]);
          var d = item.match(/\*\*Сложность:\*\*\s*(\d)/); if (d) q.diff = +d[1];
          if (/\*\*Раздел:\*\*\s*Linux/i.test(item)) q.linux = true;
          var w = item.match(/⚠\s*моя ошибка\s*(?:\((.*)\))?\s*$/);
          if (w) q.mistake = clean(w[1] || '') || 'да';
          lastField = null;
        } else if ((mo = item.match(/^([А-ЯA-Z])\)\s*(.*)$/))) {
          q.options.push({ letter: mo[1], text: clean(mo[2].replace(/✅/g, '')), correct: /✅/.test(mo[2]) });
          lastField = null;
        } else if ((mf = item.match(/^\*\*([^*]+?):\*\*\s*(.*)$/))) {
          var key = mf[1].toLowerCase(), val = clean(mf[2]);
          if (key.indexOf('ответ') === 0) lastField = 'answer';
          else if (key.indexOf('почему') === 0) lastField = 'why';
          else if (key.indexOf('подвох') === 0) { lastField = 'trap'; if (key !== 'подвох') val = '(' + mf[1].replace(/^подвох\s*/i, '').replace(/[()]/g, '') + ') ' + val; }
          else { lastField = 'why'; val = mf[1] + ': ' + val; }
          q[lastField] = q[lastField] ? q[lastField] + ' ' + val : val;
        }
      } else if (line.trim() && lastField) {
        q[lastField] += ' ' + clean(line);
      }
    });

    var all = [];
    blocks.forEach(function (b) {
      var lb = LINUX_RE.test(b.title);
      b.questions.forEach(function (x) { prepare(x); if (lb) x.linux = true; all.push(x); });
    });
    blocks = blocks.filter(function (b) { return b.questions.length; });
    return { blocks: blocks, ideas: ideas, questions: all, updated: updated };
  }
  // Блок урока считается «Linux», если в названии есть одно из этих слов.
  // Отдельный вопрос из другого блока: дописать в строку «Тип» — · **Раздел:** Linux
  var LINUX_RE = /linux|wsl|ubuntu|терминал|bash|apt|sudo|nano|права доступа/i;

  // ================== 1б. Разбор «Шпаргалки команд» ==================
  // Любая таблица: 1-я колонка — команда/термин, 2-я — что делает/что значит. Заголовок ## — тема.
  var CHEAT_BLOCK = 'Шпаргалка команд';
  function parseCheat(md) {
    var lines = String(md || '').replace(/\r/g, '').split('\n'), section = 'Разное', header = null, items = [];
    lines.forEach(function (line) {
      var m;
      if ((m = line.match(/^##\s+(.*)$/))) { section = clean(m[1]); header = null; return; }
      if (!/^\s*\|/.test(line)) { header = null; return; }
      var cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
      if (cells.every(function (c) { return /^:?-{2,}:?$/.test(c) || !c; })) return;
      if (!header) { header = cells; return; }
      var term = cells[0].replace(/`/g, '').trim(), def = clean(cells[1] || '').replace(/`/g, '').trim();
      if (!term || !def) return;
      items.push({ section: section, term: term, def: def, h0: header[0] || 'Команда', h1: header[1] || '' });
    });
    var defCount = {};
    items.forEach(function (it) { defCount[norm(it.def)] = (defCount[norm(it.def)] || 0) + 1; });
    return items.map(function (it) {
      var does = /делает/i.test(it.h1);
      return {
        id: 'К:' + it.term, kind: 'cheat', block: CHEAT_BLOCK, section: it.section, linux: true,
        term: it.term, def: it.def, isCmd: /команд/i.test(it.h0), canReverse: defCount[norm(it.def)] === 1,
        text: (does ? 'Что делает «' : 'Что значит «') + it.term + '»?',
        diff: 1, mistake: null, options: [], answer: '', why: '', trap: ''
      };
    });
  }
  // Перед показом карточки: случайно «команда → описание» или «описание → команда», 3 неверных варианта.
  function prepCheat(q) {
    var pool = BANK.questions.filter(function (x) { return x.kind === 'cheat' && x !== q; });
    var reverse = q.canReverse && Math.random() < 0.5, field = reverse ? 'term' : 'def';
    var same = shuffle(pool.filter(function (x) { return x.section === q.section; }));
    var other = shuffle(pool.filter(function (x) { return x.section !== q.section; }));
    var seen = {}; seen[norm(q[field])] = 1;
    var wrong = [];
    same.concat(other).forEach(function (x) { if (wrong.length < 3 && !seen[norm(x[field])]) { seen[norm(x[field])] = 1; wrong.push(x[field]); } });
    var opts = shuffle([{ text: q[field], correct: true }].concat(wrong.map(function (t) { return { text: t, correct: false }; })));
    q.options = opts.map(function (o, i) { return { letter: 'АБВГ'[i], text: o.text, correct: o.correct }; });
    // в описании не должно быть подсказки: «Дерево папок (нужно поставить tree)» → «… поставить ___»
    var w = q.term.split(/\s+/)[0], hint = w.length >= 3 ? q.def.split(w).join('___') : q.def;
    q.text = reverse ? (q.isCmd ? 'Какая команда: «' + hint + '»?' : 'Что это: «' + hint + '»?')
                     : (q.text.indexOf('Что значит') === 0 ? 'Что значит «' : 'Что делает «') + q.term + '»?';
    q.answer = q.term + ' — ' + q.def;
    q.why = 'тема «' + q.section + '» в шпаргалке команд.';
  }

  // Определяем, как показывать вопрос. Если не получилось разобрать — «открытый» (карточка).
  function prepare(q) {
    var t = q.rawType.toLowerCase(), right = q.options.filter(function (o) { return o.correct; }).length;
    q.kind = 'open';
    if (/нескольк/.test(t) && q.options.length && right >= 1) q.kind = 'multi';
    else if (/выбор/.test(t) && q.options.length && right === 1) q.kind = 'single';
    else if (/расч[её]т/.test(t)) {
      var n = (q.answer.match(/(\d+(?:[.,]\d+)?)/) || [])[1];
      if (n) { q.kind = 'calc'; q.num = parseFloat(n.replace(',', '.')); }
    } else if (/порядк/.test(t)) {
      var seq = stripEnd(q.answer).split(/\s*→\s*/).map(stripEnd).filter(Boolean);
      if (seq.length >= 2) { q.kind = 'order'; q.seq = seq; }
    } else if (/сопостав/.test(t)) {
      var pairs = stripEnd(q.answer).split(';').map(function (p) {
        var i = p.indexOf(' — '); return i > 0 ? [stripEnd(p.slice(0, i)), stripEnd(p.slice(i + 3))] : null;
      });
      if (pairs.length >= 2 && pairs.every(Boolean)) { q.kind = 'match'; q.pairs = pairs; }
    } else if (/сортир/.test(t)) {
      var groups = stripEnd(q.answer).split(';').map(function (p) {
        var i = p.indexOf(' — '); if (i < 0) return null;
        return { name: stripEnd(p.slice(0, i)), items: p.slice(i + 3).split(',').map(stripEnd).filter(Boolean) };
      });
      if (groups.length >= 2 && groups.every(Boolean)) { q.kind = 'sort'; q.groups = groups; }
    }
    if (q.kind === 'open' && q.options.length && right === 1) q.kind = 'single';
  }

  var KIND_NAMES = {
    single: 'Выбор одного', multi: 'Выбор нескольких', calc: 'Расчёт', order: 'По порядку',
    match: 'Сопоставление', sort: 'Сортировка', open: 'Открытый', cheat: 'Команда'
  };

  // ================== 2. Прогресс (localStorage) ==================

  var KEY = 'ase-trainer-v1';
  var store = load();
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { q: {}, sessions: [] }; }
    catch (e) { return { q: {}, sessions: [] }; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} pushCloud(); }

  // ---- Синхронизация между устройствами (только в опубликованной версии на claude.ai) ----
  var cloud = null, cloudTimer = null, cloudState = '';
  function pushCloud(now) {
    if (!cloud) return;
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(function () {
      cloud.set({ data: JSON.stringify(store), ts: Date.now() })
        .then(function () { cloudState = 'ok'; setMeta(); })
        .catch(function () { cloudState = 'err'; setMeta(); });
    }, now ? 0 : 800);
  }
  function merge(a, b) {
    var reset = Math.max(a.resetTs || 0, b.resetTs || 0), out = { q: {}, sessions: [], resetTs: reset };
    [a, b].forEach(function (s) {
      Object.keys(s.q || {}).forEach(function (id) {
        var r = s.q[id], cur = out.q[id];
        if ((r.ts || 0) <= reset) return;
        if (!cur || (r.ts || 0) > (cur.ts || 0)) out.q[id] = r;
      });
      (s.sessions || []).forEach(function (x) {
        if (x.ts > reset && !out.sessions.some(function (y) { return y.ts === x.ts; })) out.sessions.push(x);
      });
    });
    out.sessions.sort(function (x, y) { return x.ts - y.ts; });
    out.sessions = out.sessions.slice(-50);
    return out;
  }
  function pullCloud() {
    if (!cloud) return Promise.resolve();
    return cloud.get().then(function (snap) {
      if (!snap.exists && snap.metadata && snap.metadata.fromCache) return; // не знаем, что на сервере — не трогаем
      var remote = { q: {}, sessions: [] };
      if (snap.exists) { try { remote = JSON.parse(snap.data().data) || remote; } catch (e) {} }
      var before = JSON.stringify(store);
      store = merge(store, remote);
      try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
      if (JSON.stringify(store) !== JSON.stringify(merge(remote, {}))) pushCloud(true); else { cloudState = 'ok'; setMeta(); }
      if (JSON.stringify(store) !== before && !/^#?session/.test(location.hash.replace('#', ''))) route();
    });
  }
  function initCloud() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      var db = r[0], user = r[1];
      if (!db || !user) return;
      return user.id().then(function (id) {
        if (!id) return;
        cloud = db.doc('data/users/' + id + '/trainer');
        return pullCloud();
      });
    }).catch(function () { cloudState = 'err'; setMeta(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') pullCloud().catch(function () {}); });
  }
  function rec(id) { return store.q[id] || { seen: 0, right: 0, wrong: 0, streak: 0, last: null }; }
  function record(id, ok) {
    var r = rec(id);
    r.seen++; if (ok) { r.right++; r.streak++; } else { r.wrong++; r.streak = 0; }
    r.last = ok; r.ts = Date.now();
    store.q[id] = r; save();
  }
  // new — не решал; wrong — последний раз ошибся; learning — решал верно 1 раз; mastered — 2+ раза подряд
  function status(id) {
    var r = store.q[id];
    if (!r || !r.seen) return 'new';
    if (r.last === false) return 'wrong';
    return r.streak >= 2 ? 'mastered' : 'learning';
  }
  var STATUS_NAMES = { new: 'новый', wrong: 'ошибка', learning: 'учу', mastered: 'освоен' };

  // ================== 3. Утилиты ==================

  function buildBank(md, cheatMd) {
    var b = parseBank(md || '');
    var cheat = parseCheat(cheatMd || '');
    if (cheat.length) { b.blocks.push({ title: CHEAT_BLOCK, questions: cheat }); b.questions = b.questions.concat(cheat); }
    b.cheatCount = cheat.length;
    return b;
  }
  var BANK = buildBank(window.BANK_MD, window.CHEAT_MD);
  var app = document.getElementById('app');

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function shuffleNot(a) { if (a.length < 2) return a.slice(); var s; do { s = shuffle(a); } while (s.join('|') === a.join('|')); return s; }
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е').trim(); }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c); }
  function shortBlock(t) { return t.replace(/^Модуль\s*(\d+)\s*·\s*/, 'М$1 · '); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }

  // ================== 4. Главная ==================

  function viewHome() {
    var qs = BANK.questions;
    if (!qs.length) { app.innerHTML = noBank(); return; }
    var c = { new: 0, wrong: 0, learning: 0, mastered: 0 };
    qs.forEach(function (q) { c[status(q.id)]++; });
    var mist = qs.filter(function (q) { return q.mistake; });
    var mistDone = mist.filter(function (q) { return status(q.id) === 'mastered'; }).length;
    var tot = 0, ok = 0; Object.keys(store.q).forEach(function (k) { tot += store.q[k].seen; ok += store.q[k].right; });
    var pct = Math.round(c.mastered / qs.length * 100);

    var blocksHtml = BANK.blocks.map(function (b) {
      var n = b.questions.length, m = 0, l = 0;
      b.questions.forEach(function (q) { var s = status(q.id); if (s === 'mastered') m++; else if (s === 'learning') l++; });
      return '<div class="block-progress"><div><div class="t">' + esc(b.title) + '</div><div class="faint" style="font-size:12px">' + plural(n, 'вопрос', 'вопроса', 'вопросов') + '</div></div>' +
        '<div class="bar"><i class="m" style="width:' + (m / n * 100) + '%"></i><i class="l" style="width:' + (l / n * 100) + '%"></i></div>' +
        '<div class="n">' + m + ' / ' + n + '</div></div>';
    }).join('');

    var sess = store.sessions.slice(-5).reverse().map(function (s) {
      var d = new Date(s.ts);
      return '<div class="qitem"><span class="dot ' + (s.right / s.total >= .8 ? 'mastered' : s.right / s.total >= .5 ? 'learning' : 'wrong') + '"></span>' +
        '<span class="txt">' + esc(s.title || 'Тренировка') + '</span><span class="muted">' + s.right + ' из ' + s.total + '</span>' +
        '<span class="faint" style="width:110px;text-align:right">' + d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) + '</span></div>';
    }).join('');

    app.innerHTML =
      '<h1>Привет! Тренируемся?</h1>' +
      '<p class="sub">Освоено ' + pct + '% банка. Вопрос считается освоенным, когда ответил верно 2 раза подряд.</p>' +
      '<div class="grid stats">' +
        stat(c.mastered + '<span> / ' + qs.length + '</span>', 'освоено вопросов', true) +
        stat(c.wrong, 'ответил неверно в последний раз') +
        stat(mistDone + '<span> / ' + mist.length + '</span>', '⚠ мои ошибки с уроков исправлены') +
        stat(tot ? Math.round(ok / tot * 100) + '%' : '—', 'точность за всё время') +
      '</div>' +
      '<h2>Быстрый старт</h2>' +
      '<div class="row">' +
        '<button class="btn primary" data-go="quick">Тренировка · 10 вопросов</button>' +
        '<button class="btn" data-go="mistakes">⚠ Мои ошибки (' + mist.length + ')</button>' +
        '<button class="btn" data-go="weak"' + (c.wrong + c.new ? '' : ' disabled') + '>Новые и слабые (' + (c.wrong + c.new) + ')</button>' +
      '</div>' +
      '<h2>Прогресс по урокам</h2>' +
      '<div class="card">' + blocksHtml +
        '<div class="legend"><span><i style="background:var(--accent)"></i>освоен</span><span><i style="background:rgba(224,137,61,.42)"></i>учу</span><span><i style="background:var(--surface-2);border:1px solid var(--border)"></i>ещё не решал</span></div>' +
      '</div>' +
      (sess ? '<h2>Последние тренировки</h2><div class="card" style="padding:8px 20px">' + sess + '</div>' : '') +
      transferHtml() +
      footer();

    app.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () {
        var g = b.getAttribute('data-go'), list, title;
        if (g === 'quick') { list = shuffle(qs).slice(0, 10); title = 'Быстрая тренировка'; }
        if (g === 'mistakes') { list = shuffle(mist); title = '⚠ Мои ошибки'; }
        if (g === 'weak') { list = shuffle(qs.filter(function (q) { var s = status(q.id); return s === 'wrong' || s === 'new'; })); title = 'Новые и слабые'; }
        startSession(list, title);
      };
    });
    bindFooter();
    bindTransfer();
  }
  function stat(n, l, acc) { return '<div class="card stat' + (acc ? ' accent' : '') + '"><div class="num">' + n + '</div><div class="lbl">' + l + '</div></div>'; }

  // ---- Перенос прогресса между устройствами кодом ----
  function transferHtml() {
    return '<h2>Перенос прогресса</h2><div class="card">' +
      '<p class="muted" style="margin:0 0 12px">Прогресс хранится в этом браузере. Чтобы перенести его на другое устройство: здесь нажми «Скопировать код», отправь код себе (например, в «Избранное» Telegram), на другом устройстве вставь его в поле и нажми «Загрузить». Прогресс объединится, ничего не потеряется.</p>' +
      '<textarea class="input" id="tr-code" rows="3" style="width:100%;font-size:13px;resize:vertical" placeholder="Сюда вставь код с другого устройства"></textarea>' +
      '<div class="row" style="margin-top:10px"><button class="btn" id="tr-copy">Скопировать код</button><button class="btn primary" id="tr-load">Загрузить код</button><span class="muted" id="tr-msg"></span></div></div>';
  }
  function bindTransfer() {
    var ta = document.getElementById('tr-code'), msg = document.getElementById('tr-msg');
    if (!ta) return;
    document.getElementById('tr-copy').onclick = function () {
      var code = 'ASE1:' + btoa(unescape(encodeURIComponent(JSON.stringify(store))));
      ta.value = code; ta.select();
      var ok = function () { msg.textContent = 'Код скопирован'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, function () { msg.textContent = 'Выдели код в поле и скопируй вручную'; });
        else { document.execCommand('copy'); ok(); }
      } catch (e) { msg.textContent = 'Выдели код в поле и скопируй вручную'; }
    };
    document.getElementById('tr-load').onclick = function () {
      var v = ta.value.trim();
      try {
        if (v.indexOf('ASE1:') !== 0) throw 0;
        var other = JSON.parse(decodeURIComponent(escape(atob(v.slice(5)))));
        if (!other || typeof other.q !== 'object') throw 0;
        store = merge(store, other); save(); route();
        var m = document.getElementById('tr-msg'); if (m) m.textContent = 'Готово, прогресс объединён';
      } catch (e) { msg.textContent = 'Код не подошёл: проверь, что скопирован целиком'; }
    };
  }

  function footer() {
    return '<div class="foot"><span>Банк вопросов обновлён: ' + esc(BANK.updated || '—') + ' · ' + plural(BANK.questions.length, 'вопрос', 'вопроса', 'вопросов') + '</span>' +
      '<button id="load-md">Загрузить банк вручную (.md)</button>' +
      '<button id="reset">Сбросить прогресс</button></div>';
  }
  function bindFooter() {
    var r = document.getElementById('reset');
    if (r) r.onclick = function () {
      if (!r.dataset.sure) { r.dataset.sure = '1'; r.textContent = 'Точно стереть весь прогресс? Нажми ещё раз'; return; }
      store = { q: {}, sessions: [], resetTs: Date.now() }; save(); route();
    };
    var l = document.getElementById('load-md');
    if (l) l.onclick = pickFile;
  }
  // Запасной путь: выбрать «Банк вопросов.md» вручную, если bank.js не обновился.
  function pickFile() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.md,text/markdown,text/plain';
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { window.BANK_MD = rd.result; BANK = buildBank(rd.result, window.CHEAT_MD); setMeta(); route(); };
      rd.readAsText(f, 'utf-8');
    };
    inp.click();
  }
  function noBank() {
    return '<div class="card empty"><h3>Вопросы не найдены</h3><p>Запусти <b>update-bank.bat</b> в папке тренажёра (он скопирует «Банк вопросов» из Obsidian) и обнови страницу.</p>' +
      '<button class="btn primary" id="load-md2">Или выбрать файл «Банк вопросов.md»</button></div>';
  }

  // ================== 5. Тесты: выбор ==================

  var filt = { block: 'all', kinds: {}, onlyMistakes: false, linux: false, count: 10 };

  function viewTests() {
    var qs = BANK.questions;
    if (!qs.length) { app.innerHTML = noBank(); document.getElementById('load-md2').onclick = pickFile; return; }
    var kindsPresent = Object.keys(KIND_NAMES).filter(function (k) { return qs.some(function (q) { return q.kind === k; }); });

    function selected() {
      var anyKind = Object.keys(filt.kinds).some(function (k) { return filt.kinds[k]; });
      return qs.filter(function (q) {
        return (filt.block === 'all' || q.block === filt.block) &&
          (!anyKind || filt.kinds[q.kind]) && (!filt.onlyMistakes || q.mistake) && (!filt.linux || q.linux);
      });
    }
    function draw() {
      var sel = selected();
      app.innerHTML =
        '<h1>Тесты</h1><p class="sub">Выбери урок и тип вопросов. Вопросы с пометкой <span class="tag warn">⚠ моя ошибка</span> — те, где на уроке ответил неверно.</p>' +
        '<div class="card">' +
          '<div class="filter-row"><div class="lbl">Урок</div><div class="chips">' +
            chip('block', 'all', 'Все', filt.block === 'all') +
            BANK.blocks.map(function (b) { return chip('block', b.title, shortBlock(b.title), filt.block === b.title); }).join('') +
          '</div></div>' +
          '<div class="filter-row"><div class="lbl">Тип</div><div class="chips">' +
            kindsPresent.map(function (k) { return chip('kind', k, KIND_NAMES[k] + ' · ' + qs.filter(function (q) { return q.kind === k; }).length, !!filt.kinds[k]); }).join('') +
          '</div></div>' +
          '<div class="filter-row"><div class="lbl">Особые</div><div class="chips">' +
            chip('mist', '1', '⚠ Только мои ошибки', filt.onlyMistakes) +
            chip('linux', '1', 'Только Linux', filt.linux) +
          '</div></div>' +
          '<div class="filter-row"><div class="lbl">Сколько</div><div class="chips">' +
            [5, 10, 20, 0].map(function (n) { return chip('count', String(n), n ? String(n) : 'Все', filt.count === n); }).join('') +
          '</div></div>' +
          '<div class="row" style="justify-content:space-between;margin-top:6px"><span class="muted">Подходит: ' + plural(sel.length, 'вопрос', 'вопроса', 'вопросов') + '</span>' +
          '<button class="btn primary" id="start"' + (sel.length ? '' : ' disabled') + '>Начать</button></div>' +
        '</div>' +
        '<h2>Вопросы</h2><div class="card qlist" style="padding:6px 16px">' +
          (sel.map(function (q) {
            var s = status(q.id);
            return '<div class="qitem"><span class="dot ' + s + '" title="' + STATUS_NAMES[s] + '"></span><span class="id">' + esc(dispId(q)) + '</span>' +
              '<span class="txt">' + esc(q.text) + '</span>' + (q.mistake ? '<span class="tag warn">⚠</span>' : '') +
              '<span class="tag">' + KIND_NAMES[q.kind] + '</span></div>';
          }).join('') || '<div class="empty">Ничего не подходит под фильтр</div>') +
        '</div>' + footer();

      app.querySelectorAll('.chip').forEach(function (c) {
        c.onclick = function () {
          var t = c.getAttribute('data-t'), v = c.getAttribute('data-v');
          if (t === 'block') filt.block = v;
          if (t === 'kind') filt.kinds[v] = !filt.kinds[v];
          if (t === 'mist') filt.onlyMistakes = !filt.onlyMistakes;
          if (t === 'linux') filt.linux = !filt.linux;
          if (t === 'count') filt.count = +v;
          draw();
        };
      });
      document.getElementById('start').onclick = function () {
        var list = shuffle(sel); if (filt.count) list = list.slice(0, filt.count);
        startSession(list, filt.block === 'all' ? 'Тест по всем урокам' : shortBlock(filt.block));
      };
      bindFooter();
    }
    draw();
  }
  function chip(t, v, label, on) { return '<button class="chip' + (on ? ' on' : '') + '" data-t="' + t + '" data-v="' + esc(v) + '">' + esc(label) + '</button>'; }

  // ================== 6. Тесты: сессия ==================

  var session = null;

  function startSession(list, title) {
    if (!list.length) return;
    session = { list: list, i: 0, results: [], title: title, from: /^#?linux/.test(location.hash) || (/^#?session/.test(location.hash) && session && session.from === 'linux') ? 'linux' : 'tests' };
    if (location.hash !== '#session') location.hash = '#session'; else viewSession();
  }

  function viewSession() {
    if (!session) { location.hash = '#tests'; return; }
    if (session.i >= session.list.length) return viewResult();
    var q = session.list[session.i], n = session.list.length;
    if (q.kind === 'cheat') prepCheat(q);
    app.innerHTML =
      '<div class="session-top"><a class="back" style="margin:0" href="#' + session.from + '">✕ Выйти</a>' +
      '<div class="bar"><i class="m" style="width:' + (session.i / n * 100) + '%"></i></div>' +
      '<span class="muted">' + (session.i + 1) + ' / ' + n + '</span></div>' +
      '<div class="card qcard' + (q.mistake ? ' is-mistake' : '') + '">' +
        '<div class="qmeta"><span class="tag">' + esc(dispId(q)) + '</span><span class="tag">' + esc(shortBlock(q.block)) + '</span>' +
        '<span class="tag">' + KIND_NAMES[q.kind] + '</span><span class="tag">' + '●'.repeat(q.diff) + '<span style="opacity:.3">' + '●'.repeat(Math.max(0, 3 - q.diff)) + '</span></span>' +
        (q.mistake ? '<span class="tag warn">⚠ моя ошибка</span>' : '') + '</div>' +
        '<p class="qtext">' + esc(q.text) + '</p>' +
        '<div id="body"></div><div id="fb"></div>' +
        '<div class="actions" id="acts"></div>' +
      '</div>';
    RENDER[q.kind](q, document.getElementById('body'), document.getElementById('acts'));
  }

  function finish(q, ok, detail) {
    record(q.id, ok);
    session.results.push({ q: q, ok: ok });
    var fb = document.getElementById('fb');
    var html = '<div class="feedback ' + (ok ? 'good' : 'bad') + '"><div class="verdict">' + (ok ? '✓ Верно' : '✕ Не совсем') + '</div>';
    if (detail) html += '<p>' + detail + '</p>';
    if (q.answer && q.kind !== 'open') html += '<p><span class="k">Ответ:</span> ' + esc(q.answer) + '</p>';
    if (q.why) html += '<p><span class="k">Почему:</span> ' + esc(q.why) + '</p>';
    if (q.trap) html += '<p><span class="k">Подвох:</span> ' + esc(q.trap) + '</p>';
    if (q.mistake && q.mistake !== 'да') html += '<p class="warnline">⚠ На уроке тут была ошибка: ' + esc(q.mistake) + '</p>';
    fb.innerHTML = html + '</div>';
    var acts = document.getElementById('acts');
    acts.innerHTML = '<button class="btn primary" id="next">' + (session.i + 1 < session.list.length ? 'Дальше →' : 'Итоги') + '</button>';
    var nx = document.getElementById('next'); nx.focus();
    nx.onclick = function () { session.i++; viewSession(); window.scrollTo(0, 0); };
  }

  function checkBtn(acts, label, fn, enabled) {
    acts.innerHTML = '<button class="btn primary" id="chk"' + (enabled === false ? ' disabled' : '') + '>' + (label || 'Проверить') + '</button>';
    var b = document.getElementById('chk'); b.onclick = fn; return b;
  }

  var RENDER = {
    cheat: function (q, body, acts) { RENDER.single(q, body, acts); },
    single: function (q, body, acts) {
      q.options.forEach(function (o) {
        var b = el('<button class="opt"><span class="letter">' + esc(o.letter) + '</span><span>' + esc(o.text) + '</span></button>');
        b.onclick = function () {
          body.querySelectorAll('.opt').forEach(function (x, i) {
            x.disabled = true;
            if (q.options[i].correct) x.classList.add('right');
          });
          if (!o.correct) b.classList.add('wrongpick');
          finish(q, o.correct);
        };
        body.appendChild(b);
      });
    },

    multi: function (q, body, acts) {
      var picked = {};
      body.appendChild(el('<p class="muted" style="margin:-8px 0 12px;font-size:13px">Здесь может быть несколько правильных ответов.</p>'));
      q.options.forEach(function (o, i) {
        var b = el('<button class="opt"><span class="letter">' + esc(o.letter) + '</span><span>' + esc(o.text) + '</span></button>');
        b.onclick = function () { picked[i] = !picked[i]; b.classList.toggle('sel', picked[i]); chk.disabled = !Object.keys(picked).some(function (k) { return picked[k]; }); };
        body.appendChild(b);
      });
      var chk = checkBtn(acts, 'Проверить', function () {
        var ok = true;
        body.querySelectorAll('.opt').forEach(function (x, i) {
          x.disabled = true; x.classList.remove('sel');
          var o = q.options[i];
          if (o.correct && picked[i]) x.classList.add('right');
          else if (o.correct) { x.classList.add('missed'); ok = false; }
          else if (picked[i]) { x.classList.add('wrongpick'); ok = false; }
        });
        finish(q, ok, ok ? '' : 'Пунктиром отмечены правильные варианты, которые ты не выбрал.');
      }, false);
    },

    calc: function (q, body, acts) {
      body.innerHTML = '<div class="row"><input class="input" id="num" inputmode="decimal" placeholder="Число" style="width:160px"><span class="muted">ГБ</span></div>' +
        '<p class="faint" style="font-size:13px">Подсказка: размер = параметры (млрд) × байт на параметр.</p>';
      var inp = document.getElementById('num');
      inp.focus();
      function go() {
        var v = parseFloat(inp.value.replace(',', '.'));
        if (isNaN(v)) { inp.focus(); return; }
        inp.disabled = true;
        var ok = Math.abs(v - q.num) <= Math.max(0.5, q.num * 0.1);
        finish(q, ok, ok ? '' : 'Ты ответил ' + esc(inp.value) + ', а правильно ≈ ' + q.num + '.');
      }
      inp.onkeydown = function (e) { if (e.key === 'Enter' && !inp.disabled) { e.preventDefault(); go(); } };
      checkBtn(acts, 'Проверить', go);
    },

    order: function (q, body, acts) {
      var pool = shuffleNot(q.seq), line = [];
      body.innerHTML = '<p class="muted" style="margin:-8px 0 10px;font-size:13px">Нажимай по порядку. Нажми в строке, чтобы убрать.</p><div class="order-line" id="ol"></div><div class="order-pool" id="op"></div>';
      var ol = document.getElementById('ol'), op = document.getElementById('op');
      var chk;
      function draw() {
        ol.innerHTML = ''; op.innerHTML = '';
        line.forEach(function (t, i) { var c = el('<button class="order-chip">' + esc(t) + '</button>'); c.onclick = function () { line.splice(i, 1); pool.push(t); draw(); }; ol.appendChild(c); });
        pool.forEach(function (t, i) { var c = el('<button class="order-chip">' + esc(t) + '</button>'); c.onclick = function () { pool.splice(i, 1); line.push(t); draw(); }; op.appendChild(c); });
        if (!line.length) ol.innerHTML = '<span class="faint" style="padding:6px">сюда встанет порядок…</span>';
        op.style.display = pool.length ? '' : 'none';
        if (chk) chk.disabled = pool.length > 0;
      }
      chk = checkBtn(acts, 'Проверить', function () {
        var ok = line.join('|') === q.seq.join('|');
        ol.querySelectorAll('.order-chip').forEach(function (c, i) { c.classList.add(line[i] === q.seq[i] ? 'right' : 'bad'); c.disabled = true; });
        finish(q, ok, ok ? '' : 'Правильно: ' + q.seq.map(esc).join(' → '));
      }, false);
      draw();
    },

    match: function (q, body, acts) {
      var rights = shuffle(q.pairs.map(function (p) { return p[1]; }));
      body.innerHTML = q.pairs.map(function (p, i) {
        return '<div class="match-row"><div class="left">' + esc(p[0]) + '</div><span class="faint">→</span><div><select class="input" data-i="' + i + '"><option value="">— выбери —</option>' +
          rights.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select><div class="res"></div></div></div>';
      }).join('');
      var sels = body.querySelectorAll('select');
      sels.forEach(function (s) { s.onchange = function () { chk.disabled = [].some.call(sels, function (x) { return !x.value; }); }; });
      var chk = checkBtn(acts, 'Проверить', function () {
        var ok = true;
        sels.forEach(function (s, i) {
          s.disabled = true;
          var good = s.value === q.pairs[i][1];
          if (!good) ok = false;
          s.nextSibling.innerHTML = good ? '<span class="ok">✓ верно</span>' : '<span class="no">✕ правильно: ' + esc(q.pairs[i][1]) + '</span>';
        });
        finish(q, ok);
      }, false);
    },

    sort: function (q, body, acts) {
      var items = [];
      q.groups.forEach(function (g, gi) { g.items.forEach(function (t) { items.push({ t: t, g: gi }); }); });
      items = shuffle(items);
      var pick = {};
      body.innerHTML = '<p class="muted" style="margin:-8px 0 10px;font-size:13px">Для каждого пункта выбери группу.</p>' + items.map(function (it, i) {
        return '<div class="sort-row"><span class="item">' + esc(it.t) + '</span><div class="chips">' +
          q.groups.map(function (g, gi) { return '<button class="chip" data-i="' + i + '" data-g="' + gi + '">' + esc(g.name) + '</button>'; }).join('') +
          '</div><span class="res"></span></div>';
      }).join('');
      body.querySelectorAll('.chip').forEach(function (c) {
        c.onclick = function () {
          var i = c.getAttribute('data-i'); pick[i] = +c.getAttribute('data-g');
          body.querySelectorAll('.chip[data-i="' + i + '"]').forEach(function (x) { x.classList.toggle('on', x === c); });
          chk.disabled = Object.keys(pick).length < items.length;
        };
      });
      var chk = checkBtn(acts, 'Проверить', function () {
        var ok = true;
        body.querySelectorAll('.sort-row').forEach(function (row, i) {
          row.querySelectorAll('.chip').forEach(function (c) { c.disabled = true; });
          var good = pick[i] === items[i].g; if (!good) ok = false;
          row.querySelector('.res').innerHTML = good ? '<span class="tag good">✓</span>' : '<span class="tag bad">→ ' + esc(q.groups[items[i].g].name) + '</span>';
        });
        finish(q, ok);
      }, false);
    },

    open: function (q, body, acts) {
      body.innerHTML = '<p class="muted" style="margin:-8px 0 0;font-size:13px">Ответь вслух или в уме своими словами, потом открой ответ и честно оцени себя.</p><div id="ans"></div>';
      checkBtn(acts, 'Показать ответ', function () {
        var list = q.options.length ? '<ul style="margin:6px 0">' + q.options.filter(function (o) { return o.correct; }).map(function (o) { return '<li>' + esc(o.text) + '</li>'; }).join('') + '</ul>' : '';
        document.getElementById('ans').innerHTML = '<div class="feedback"><div class="verdict" style="color:var(--accent)">Ответ</div><p>' + esc(q.answer || '') + '</p>' + list + '</div>';
        acts.innerHTML = '<button class="btn" id="no">✕ Не знал</button><button class="btn primary" id="yes">✓ Знал</button>';
        document.getElementById('yes').onclick = function () { document.getElementById('ans').innerHTML = ''; finishOpen(true); };
        document.getElementById('no').onclick = function () { document.getElementById('ans').innerHTML = ''; finishOpen(false); };
      });
      function finishOpen(ok) { q.kindShownAnswer = true; finish(q, ok, '<span class="k">Ответ:</span> ' + esc(q.answer)); }
    }
  };

  function viewResult() {
    var s = session, ok = s.results.filter(function (r) { return r.ok; }).length, n = s.results.length;
    if (!s.saved) { store.sessions.push({ ts: Date.now(), total: n, right: ok, title: s.title }); store.sessions = store.sessions.slice(-50); save(); s.saved = true; }
    var wrong = s.results.filter(function (r) { return !r.ok; }).map(function (r) { return r.q; });
    var p = Math.round(ok / n * 100);
    app.innerHTML =
      '<h1>' + (p >= 80 ? 'Отлично!' : p >= 50 ? 'Неплохо' : 'Есть над чем поработать') + '</h1>' +
      '<p class="sub">' + esc(s.title) + ': ' + ok + ' из ' + n + ' (' + p + '%)</p>' +
      '<div class="card" style="padding:6px 16px">' + s.results.map(function (r) {
        return '<div class="qitem"><span class="dot ' + (r.ok ? 'mastered' : 'wrong') + '"></span><span class="id">' + esc(dispId(r.q)) + '</span><span class="txt">' + esc(r.q.text) + '</span>' +
          (r.q.mistake ? '<span class="tag warn">⚠</span>' : '') + '<span class="tag ' + (r.ok ? 'good' : 'bad') + '">' + (r.ok ? 'верно' : 'ошибка') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="row" style="margin-top:20px">' +
        (wrong.length ? '<button class="btn primary" id="again">Повторить ошибки (' + wrong.length + ')</button>' : '') +
        (s.from === 'linux' ? '<a class="btn" href="#linux">К разделу Linux</a>' : '<a class="btn" href="#tests">К тестам</a>') + '<a class="btn ghost" href="#home">На главную</a></div>';
    var a = document.getElementById('again');
    if (a) a.onclick = function () { startSession(shuffle(wrong), 'Работа над ошибками'); };
  }

  function dispId(q) { return q.kind === 'cheat' ? '$_' : q.id; }

  // ================== 6б. Изучение Linux ==================

  function viewLinux() {
    var lq = BANK.questions.filter(function (q) { return q.linux && q.kind !== 'cheat'; });
    var cards = BANK.questions.filter(function (q) { return q.kind === 'cheat'; });
    var mist = lq.filter(function (q) { return q.mistake; });
    function done(list) { return list.filter(function (q) { return status(q.id) === 'mastered'; }).length; }
    var sections = [];
    cards.forEach(function (c) { if (sections.indexOf(c.section) < 0) sections.push(c.section); });

    app.innerHTML =
      '<h1>Изучение Linux</h1>' +
      '<p class="sub">Всё про Linux в одном месте: вопросы с уроков и тест по «Шпаргалке команд». Эти же вопросы попадаются и в общих тестах.</p>' +
      '<div class="grid stats">' +
        stat(done(lq) + '<span> / ' + lq.length + '</span>', 'вопросов по Linux освоено', true) +
        stat(done(cards) + '<span> / ' + cards.length + '</span>', 'команд освоено') +
        stat(done(mist) + '<span> / ' + mist.length + '</span>', '⚠ мои ошибки по Linux исправлены') +
        stat(sections.length, 'тем в шпаргалке') +
      '</div>' +
      '<h2>Тренировка</h2><div class="row">' +
        '<button class="btn primary" data-lx="mix">Всё вперемешку · 15</button>' +
        '<button class="btn" data-lx="q"' + (lq.length ? '' : ' disabled') + '>Вопросы с уроков (' + lq.length + ')</button>' +
        '<button class="btn" data-lx="cmd"' + (cards.length ? '' : ' disabled') + '>Команды (' + cards.length + ')</button>' +
        '<button class="btn" data-lx="mist"' + (mist.length ? '' : ' disabled') + '>⚠ Мои ошибки (' + mist.length + ')</button>' +
      '</div>' +
      (sections.length ? '<h2>Команды по темам</h2><p class="muted" style="margin-top:-6px">Нажми на тему, чтобы потренировать только её. Тренажёр спрашивает то «что делает команда», то «какая команда это делает».</p><div class="card">' +
        sections.map(function (s) {
          var list = cards.filter(function (c) { return c.section === s; }), m = done(list), l = list.filter(function (q) { return status(q.id) === 'learning'; }).length;
          return '<div class="block-progress" style="cursor:pointer" data-sec="' + esc(s) + '"><div><div class="t">' + esc(s) + '</div><div class="faint" style="font-size:12px">' + plural(list.length, 'команда', 'команды', 'команд') + ' · нажми, чтобы начать</div></div>' +
            '<div class="bar"><i class="m" style="width:' + (m / list.length * 100) + '%"></i><i class="l" style="width:' + (l / list.length * 100) + '%"></i></div><div class="n">' + m + ' / ' + list.length + '</div></div>';
        }).join('') + '</div>' : '') +
      (sections.length ? '<h2>Шпаргалка</h2><div class="card" style="padding:6px 20px">' +
        sections.map(function (s) {
          return '<details class="cheat"><summary>' + esc(s) + '</summary>' +
            cards.filter(function (c) { return c.section === s; }).map(function (c) {
              return '<div class="cheat-row"><code>' + esc(c.term) + '</code><span>' + esc(c.def) + '</span></div>';
            }).join('') + '</details>';
        }).join('') + '</div>' : '<div class="card empty">Шпаргалка команд пока не загружена. Запусти update-bank.bat.</div>') +
      footer();

    app.querySelectorAll('[data-lx]').forEach(function (b) {
      b.onclick = function () {
        var g = b.getAttribute('data-lx');
        if (g === 'mix') startSession(shuffle(lq.concat(cards)).slice(0, 15), 'Linux вперемешку');
        if (g === 'q') startSession(shuffle(lq), 'Linux: вопросы с уроков');
        if (g === 'cmd') startSession(shuffle(cards), 'Linux: команды');
        if (g === 'mist') startSession(shuffle(mist), 'Linux: мои ошибки');
      };
    });
    app.querySelectorAll('[data-sec]').forEach(function (r) {
      r.onclick = function () {
        var s = r.getAttribute('data-sec');
        startSession(shuffle(cards.filter(function (c) { return c.section === s; })), 'Команды: ' + s);
      };
    });
    bindFooter();
  }

  // ================== 7. Схемы ==================

  function viewDiagrams() {
    var D = window.DIAGRAMS || [], groups = [];
    D.forEach(function (d) { if (groups.indexOf(d.group) < 0) groups.push(d.group); });
    // Идеи из банка, для которых ещё нет готовой схемы
    var pending = BANK.ideas.filter(function (idea) {
      return !D.some(function (d) { return d.match.some(function (m) { return norm(idea).indexOf(norm(m)) >= 0; }); });
    });
    app.innerHTML = '<h1>Схемы</h1><p class="sub">Наглядные картинки по темам. Многие интерактивные: нажимай на блоки и кнопки.</p>' +
      groups.map(function (g) {
        return '<div class="dgroup"><h2>' + esc(g) + '</h2><div class="grid three">' +
          D.filter(function (d) { return d.group === g; }).map(function (d) {
            return '<div class="card dcard" data-id="' + d.id + '"><div class="ico">' + d.icon + '</div><h3>' + esc(d.title) + '</h3><p>' + esc(d.short) + '</p></div>';
          }).join('') + '</div></div>';
      }).join('') +
      (pending.length ? '<div class="dgroup"><h2>Ждут отрисовки</h2><p class="muted" style="margin-top:-6px">Новые идеи из «Банка вопросов». Попроси Claude нарисовать их в тренажёре.</p><div class="grid three">' +
        pending.map(function (p) { return '<div class="card dcard idea"><div class="ico">✎</div><p style="color:var(--text)">' + esc(p) + '</p></div>'; }).join('') + '</div></div>' : '') +
      footer();
    app.querySelectorAll('.dcard[data-id]').forEach(function (c) { c.onclick = function () { location.hash = '#diagram-' + c.getAttribute('data-id'); }; });
    bindFooter();
  }

  function viewDiagram(id) {
    var d = (window.DIAGRAMS || []).filter(function (x) { return x.id === id; })[0];
    if (!d) { location.hash = '#diagrams'; return; }
    app.innerHTML = '<a class="back" href="#diagrams">← Все схемы</a><h1>' + esc(d.title) + '</h1><p class="sub">' + esc(d.short) + '</p><div class="card diagram-wrap" id="dg"></div>';
    d.render(document.getElementById('dg'));
  }

  // ================== 8. Навигация ==================

  function setMeta() {
    document.getElementById('bank-meta').innerHTML = plural(BANK.questions.length, 'вопрос', 'вопроса', 'вопросов') + '<br>банк от ' + esc(BANK.updated || '—') +
      (cloudState === 'ok' ? ' · синхронизировано' : cloudState === 'err' ? ' · нет связи' : '');
  }

  function route() {
    var h = location.hash.replace(/^#/, ''), i = h.indexOf('-'), part = i > 0 ? [h.slice(0, i), h.slice(i + 1)] : [h];
    var navKey = part[0] === 'session' ? (session && session.from === 'linux' ? 'linux' : 'tests') : part[0] === 'diagram' ? 'diagrams' : (part[0] || 'home');
    document.querySelectorAll('.nav a').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-route') === navKey); });
    if (part[0] === 'tests') viewTests();
    else if (part[0] === 'session') viewSession();
    else if (part[0] === 'linux') viewLinux();
    else if (part[0] === 'diagrams') viewDiagrams();
    else if (part[0] === 'diagram') viewDiagram(part[1]);
    else viewHome();
    var b2 = document.getElementById('load-md2'); if (b2) b2.onclick = pickFile;
  }

  window.addEventListener('hashchange', route);
  setMeta();
  route();
  initCloud();
  window.__trainer = { BANK: function () { return BANK; } }; // для отладки
})();
