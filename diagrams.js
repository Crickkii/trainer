/* Схемы тренажёра. Каждая схема: id, group (блок), title, short, icon,
   match (слова, по которым она узнаёт свою идею в «Банке вопросов») и render(контейнер). */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var DEFS = '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
    '<path d="M0,0 L10,5 L0,10 z" fill="#6b6861"/></marker>' +
    '<marker id="arh" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
    '<path d="M0,0 L10,5 L0,10 z" fill="#e0893d"/></marker></defs>';

  function svg(w, h, inner) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="' + NS + '">' + DEFS + inner + '</svg>'; }
  function box(id, x, y, w, h, title, sub, extra) {
    return '<g data-k="' + id + '"><rect class="s-box' + (extra || '') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12"/>' +
      '<text class="s-t" x="' + (x + w / 2) + '" y="' + (y + h / 2 - (sub ? 4 : -5)) + '" text-anchor="middle">' + esc(title) + '</text>' +
      (sub ? '<text class="s-ts" x="' + (x + w / 2) + '" y="' + (y + h / 2 + 16) + '" text-anchor="middle">' + esc(sub) + '</text>' : '') + '</g>';
  }
  function line(x1, y1, x2, y2, cls) {
    return '<line class="' + (cls || 's-line') + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#' + (/hot/.test(cls || '') ? 'arh' : 'ar') + ')"/>';
  }
  function label(x, y, t, cls, anchor) { return '<text class="' + (cls || 's-ts') + '" x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '">' + esc(t) + '</text>'; }

  // Двигает оранжевую точку по ломаной. pts = [[x,y],...]
  function moveDot(root, pts, ms, done) {
    var s = root.querySelector('svg');
    var dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', 8); dot.setAttribute('class', 's-dot'); s.appendChild(dot);
    var lens = [], total = 0;
    for (var i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); lens.push(l); total += l; }
    var t0 = null;
    function frame(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / ms), d = p * total, k = 0;
      while (k < lens.length - 1 && d > lens[k]) { d -= lens[k]; k++; }
      var f = lens[k] ? d / lens[k] : 0;
      dot.setAttribute('cx', pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f);
      dot.setAttribute('cy', pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f);
      if (p < 1) requestAnimationFrame(frame); else { dot.remove(); if (done) done(); }
    }
    requestAnimationFrame(frame);
  }
  function note(root, html) { root.querySelector('.diagram-note').innerHTML = html; }
  function hot(root, keys) {
    root.querySelectorAll('[data-k] rect').forEach(function (r) {
      r.classList.toggle('hot', keys.indexOf(r.parentNode.getAttribute('data-k')) >= 0);
    });
  }

  var D = [];

  // ---------- 1. Кухня ----------
  D.push({
    id: 'kitchen', group: 'Железо и память', icon: '🍳', match: ['кухня'],
    title: 'Кухня-аналогия',
    short: 'Повар, рабочий стол, кладовка, бригада и её стол = CPU, RAM, SSD, GPU, VRAM.',
    render: function (root) {
      var info = {
        cpu: ['Повар', 'CPU (процессор)', 'Несколько опытных «профессоров» (у Ryzen 5 5600 — 6 ядер). Управляет всем, решает сложные разнообразные задачи по очереди.'],
        ram: ['Рабочий стол', 'RAM (оперативная память)', 'Всё, с чем работают прямо сейчас. Быстро, но временно: выключил питание — стол пуст. У тебя 32 ГБ.'],
        ssd: ['Кладовка', 'SSD (накопитель)', 'Хранит всё постоянно, даже без питания. Большая, но медленнее стола: сначала надо сходить и принести.'],
        gpu: ['Бригада помощников', 'GPU (видеокарта)', 'Тысячи «школьников» (4864 ядра у RTX 3060 Ti). Каждый делает простое умножение, но все одновременно. Идеально для нейросетей.'],
        vram: ['Стол бригады', 'VRAM (видеопамять)', 'Здесь лежат параметры модели, прямо рядом с ядрами GPU. 8 ГБ, но очень быстрая (≈ 448 ГБ/с). Не влезло — часть уедет на «обычный стол» (RAM), и всё замедлится.']
      };
      var hide = false;
      function draw() {
        function b(k, x, y) { var i = info[k]; return box(k, x, y, 230, 76, i[0], hide ? '???' : i[1], ' clickable'); }
        root.innerHTML = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="muted">Нажми на блок, чтобы узнать подробнее.</span>' +
          '<button class="btn small" id="tg">' + (hide ? 'Показать подписи' : 'Скрыть подписи (проверь себя)') + '</button></div>' +
          svg(900, 380,
            label(225, 30, 'Кухня «процессора»', 's-ta') + label(675, 30, 'Кухня «видеокарты»', 's-ta') +
            '<line class="s-dash" x1="450" y1="20" x2="450" y2="360"/>' +
            b('cpu', 110, 50) + b('ram', 110, 170) + b('ssd', 110, 290) +
            b('gpu', 560, 50) + b('vram', 560, 170) +
            line(225, 290, 225, 250) + label(240, 275, 'принести', 's-ts', 'start') +
            line(225, 170, 225, 130) +
            line(340, 208, 556, 208) + label(448, 198, 'передать', 's-ts') +
            line(340, 88, 556, 88, 's-line hot') + label(448, 78, 'командует', 's-ta') +
            line(675, 170, 675, 130)) +
          '<div class="diagram-note">Повар (CPU) командует, а самую массовую работу отдаёт бригаде (GPU). Продукты едут из кладовки на стол, а потом на стол бригады.</div>';
        root.querySelector('#tg').onclick = function () { hide = !hide; draw(); };
        root.querySelectorAll('[data-k]').forEach(function (g) {
          g.onclick = function () { var i = info[g.getAttribute('data-k')]; hot(root, [g.getAttribute('data-k')]); note(root, '<b>' + i[0] + ' = ' + i[1] + '.</b> ' + i[2]); };
        });
      }
      draw();
    }
  });

  // ---------- 2. Пирамида памяти ----------
  D.push({
    id: 'pyramid', group: 'Железо и память', icon: '△', match: ['пирамида'],
    title: 'Пирамида памяти',
    short: 'Чем выше, тем быстрее и дороже. Время доступа «растянуто»: если кэш = 1 секунда…',
    render: function (root) {
      var L = [
        { k: 'cache', n: 'Кэш', real: '≈ 1 нс', st: '1 секунда', d: 'Прямо внутри процессора. Самая быстрая и самая дорогая, поэтому её всего несколько мегабайт.' },
        { k: 'ram', n: 'RAM', real: '≈ 100 нс', st: '≈ 1,5 минуты', d: 'Оперативная память: рабочий стол. Десятки гигабайт, данные исчезают без питания.' },
        { k: 'ssd', n: 'SSD', real: '≈ 50 мкс', st: '≈ 14 часов', d: 'Накопитель: хранит постоянно. Сотни гигабайт и терабайты.' },
        { k: 'hdd', n: 'HDD', real: '≈ 10 мс', st: '≈ 4 месяца', d: 'Жёсткий диск с крутящимися пластинами. Дешёвый и огромный, но самый медленный.' }
      ];
      var stretched = true;
      function draw() {
        var cx = 330, top = 40, h = 72, inner = '';
        L.forEach(function (l, i) {
          var y = top + i * (h + 6), w1 = 90 + i * 130, w2 = 90 + (i + 1) * 130;
          var pts = [cx - w1 / 2, y, cx + w1 / 2, y, cx + w2 / 2, y + h, cx - w2 / 2, y + h].join(',');
          inner += '<g data-k="' + l.k + '" style="cursor:pointer"><polygon class="s-box clickable' + (i === 0 ? ' hot' : '') + '" points="' + pts + '"/>' +
            label(cx, y + h / 2 + 6, l.n, 's-t') + '</g>' +
            label(cx + w2 / 2 + 30, y + h / 2 + 6, stretched ? l.st : l.real, i === 0 ? 's-ta' : 's-t', 'start');
        });
        inner += line(860, 330, 860, 50, 's-line hot') + label(850, 190, 'быстрее и дороже', 's-ta', 'end');
        inner += label(cx, 365, 'больше и дешевле ↓', 's-ts');
        root.innerHTML = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="muted">Время, за которое процессор получает данные:</span>' +
          '<div class="chips"><button class="chip' + (stretched ? ' on' : '') + '" data-m="1">Если кэш = 1 секунда</button><button class="chip' + (!stretched ? ' on' : '') + '" data-m="0">Реальное время</button></div></div>' +
          svg(900, 380, inner) +
          '<div class="diagram-note">Почему вся память не как кэш? <b>Быстрая память очень дорогая</b>, поэтому её мало. Пирамида — компромисс цены и скорости: компьютер сам держит часто нужное наверху.</div>';
        root.querySelectorAll('.chip').forEach(function (c) { c.onclick = function () { stretched = c.getAttribute('data-m') === '1'; draw(); }; });
        root.querySelectorAll('g[data-k]').forEach(function (g) {
          g.onclick = function () {
            var l = L.filter(function (x) { return x.k === g.getAttribute('data-k'); })[0];
            root.querySelectorAll('g[data-k] polygon').forEach(function (p) { p.classList.toggle('hot', p.parentNode === g); });
            note(root, '<b>' + l.n + '</b> (' + l.real + ', «' + l.st + '»). ' + l.d);
          };
        });
      }
      draw();
    }
  });

  // ---------- 3. Путь модели ----------
  D.push({
    id: 'path', group: 'Модель в памяти', icon: '→', match: ['путь модели'],
    title: 'Путь модели',
    short: 'SSD → RAM → VRAM → ядра GPU. Почему первый ответ долгий, а следующие быстрые.',
    render: function (root) {
      var X = { ssd: 40, ram: 255, vram: 470, gpu: 685 }, y = 200, w = 175, hh = 80;
      root.innerHTML = '<div class="row" style="margin-bottom:8px">' +
        '<button class="btn primary small" id="first">▶ Первый запрос</button><button class="btn small" id="second">▶ Следующий запрос</button></div>' +
        svg(900, 340,
          box('cpu', 355, 40, 190, 70, 'CPU', 'командует процессом') +
          '<path class="s-dash" d="M450 110 L450 150 L127 150 L127 196" marker-end="url(#ar)"/>' +
          '<path class="s-dash" d="M450 150 L772 150 L772 196" marker-end="url(#ar)"/>' +
          box('ssd', X.ssd, y, w, hh, 'SSD', 'файл модели лежит тут') +
          box('ram', X.ram, y, w, hh, 'RAM', 'промежуточная остановка') +
          box('vram', X.vram, y, w, hh, 'VRAM', 'параметры рядом с ядрами') +
          box('gpu', X.gpu, y, w, hh, 'Ядра GPU', 'считают ответ') +
          line(X.ssd + w, 240, X.ram - 4, 240) + line(X.ram + w, 240, X.vram - 4, 240) + line(X.vram + w, 240, X.gpu - 4, 240, 's-line hot') +
          label(X.ram + w + 20, 305, '≈ 16 ГБ/с (шина PCIe)', 's-ts') + label(X.vram + w + 20, 305, '≈ 448 ГБ/с', 's-ta')) +
        '<div class="diagram-note">Нажми «Первый запрос», чтобы увидеть, как модель загружается.</div>';
      var busy = false;
      function run(pts, keys, ms, msg) {
        if (busy) return; busy = true; hot(root, keys); note(root, msg);
        moveDot(root, pts, ms, function () { busy = false; });
      }
      root.querySelector('#first').onclick = function () {
        run([[127, 240], [342, 240], [557, 240], [772, 240]], ['ssd', 'ram', 'vram', 'gpu'], 3200,
          '<b>Первый запрос — долго (например, 10 секунд).</b> Модель читается с SSD в RAM, потом по шине уезжает в VRAM. Только после этого ядра GPU начинают считать.');
      };
      root.querySelector('#second').onclick = function () {
        run([[557, 240], [772, 240], [557, 240], [772, 240]], ['vram', 'gpu'], 900,
          '<b>Следующие запросы — быстро.</b> Модель уже лежит в VRAM, ядра сразу берут параметры. У Ollama модель остаётся в памяти ≈ 5 минут без дела, потом выгружается.');
      };
    }
  });

  // ---------- 4. Калькулятор ----------
  D.push({
    id: 'calc', group: 'Модель в памяти', icon: '≈', match: ['калькулятор'],
    title: 'Влезет ли модель?',
    short: 'Калькулятор: параметры × байты на параметр + запас. Под твою RTX 3060 Ti 8 ГБ.',
    render: function (root) {
      root.innerHTML = '<div class="calc"><div>' +
        '<div class="field"><label>Параметров, млрд (B)</label><input class="input" id="p" type="number" min="0.5" step="0.5" value="8"></div>' +
        '<div class="field"><label>Байт на параметр</label><select class="input" id="b">' +
          '<option value="2">2 — без сжатия (FP16)</option><option value="1">1 — сжатие до 8 бит</option><option value="0.5" selected>0,5 — сжатие до 4 бит (частый вариант)</option></select></div>' +
        '<div class="field"><label>Видеопамять, ГБ</label><input class="input" id="v" type="number" min="1" step="1" value="8"></div>' +
        '<div class="field"><label>Занято Windows и запас под разговор, ГБ</label><input class="input" id="r" type="number" min="0" step="0.5" value="2"></div>' +
        '</div><div><div class="muted">Модель займёт</div><div class="big" id="out">—</div><div class="vram" id="bar"></div>' +
        '<div class="legend"><span><i style="background:#3a3a40"></i>Windows и разговор</span><span><i style="background:var(--accent)"></i>модель</span><span><i style="background:var(--bad)"></i>не влезло → в RAM</span></div>' +
        '<div class="diagram-note" id="verdict"></div></div></div>';
      var $ = function (id) { return root.querySelector('#' + id); };
      function calc() {
        var p = +$('p').value || 0, b = +$('b').value, v = +$('v').value || 1, r = +$('r').value || 0;
        var size = p * b, free = v - r, fits = Math.min(size, Math.max(0, free)), over = Math.max(0, size - Math.max(0, free));
        var scale = Math.max(v, r + size);
        $('out').textContent = (Math.round(size * 10) / 10).toString().replace('.', ',') + ' ГБ';
        $('bar').innerHTML = '<i class="os" style="width:' + (Math.min(r, v) / scale * 100) + '%"></i><i class="model" style="width:' + (fits / scale * 100) + '%"></i><i class="over" style="width:' + (over / scale * 100) + '%"></i>';
        var msg;
        if (over > 0) msg = '<b>Не влезет.</b> Не хватает ≈ ' + over.toFixed(1).replace('.', ',') + ' ГБ: эта часть уйдёт в RAM, ответы будут <b>те же, но медленнее</b> (≈ 16 ГБ/с вместо 448). Попробуй сжатие сильнее или модель поменьше.';
        else if (free - size < 1) msg = '<b>На грани.</b> Влезает, но запаса меньше 1 ГБ: длинный разговор может не поместиться.';
        else msg = '<b>Влезет целиком в VRAM.</b> Свободно ещё ≈ ' + (free - size).toFixed(1).replace('.', ',') + ' ГБ.';
        $('verdict').innerHTML = p + 'B × ' + String(b).replace('.', ',') + ' байта = ' + (Math.round(size * 10) / 10).toString().replace('.', ',') + ' ГБ. ' + msg;
      }
      root.querySelectorAll('input,select').forEach(function (i) { i.oninput = calc; });
      calc();
    }
  });

  // ---------- 5. Цепочка ----------
  D.push({
    id: 'chain', group: 'ОС и сеть', icon: '⛓', match: ['цепочка'],
    title: 'Программа → ОС → драйвер → видеокарта',
    short: 'Кто кому передаёт просьбу, когда программе нужна видеопамять.',
    render: function (root) {
      var S = [
        ['prog', '<b>Программа</b> (например, Ollama) хочет место в видеопамяти. Напрямую к железу она не ходит.'],
        ['os', '<b>ОС</b> (Windows или Linux) делит ресурсы между программами и решает, можно ли выдать память.'],
        ['drv', '<b>Драйвер</b> — «переводчик». ОС не знает устройство конкретной видеокарты, а драйвер знает. ⚠ Этот шаг легко забыть.'],
        ['gpu', '<b>Видеокарта</b> выделяет память. Если её не хватает — ошибка «out of memory».']
      ];
      var step = -1, xs = [30, 250, 470, 690], busy = false;
      root.innerHTML = '<div class="row" style="margin-bottom:8px"><button class="btn primary small" id="nx">Следующий шаг →</button><button class="btn small" id="rs">Сначала</button></div>' +
        svg(900, 220,
          box('prog', xs[0], 70, 180, 80, 'Программа', 'просит память') +
          box('os', xs[1], 70, 180, 80, 'ОС', 'делит ресурсы') +
          box('drv', xs[2], 70, 180, 80, 'Драйвер', 'переводчик') +
          box('gpu', xs[3], 70, 180, 80, 'Видеокарта', 'железо') +
          line(212, 110, 246, 110) + line(432, 110, 466, 110) + line(652, 110, 686, 110) +
          label(560, 185, '⚠ чаще всего забывают', 's-ta') +
          '<path class="s-dash" d="M30 55 L30 45 L650 45 L650 55"/>' + label(340, 36, 'программное', 's-ts') +
          '<path class="s-dash" d="M690 55 L690 45 L870 45 L870 55"/>' + label(780, 36, 'аппаратное (железо)', 's-ts')) +
        '<div class="diagram-note">Нажимай «Следующий шаг», чтобы пройти цепочку.</div>';
      function show() { hot(root, step >= 0 ? [S[step][0]] : []); note(root, step >= 0 ? (step + 1) + ' / 4. ' + S[step][1] : 'Нажимай «Следующий шаг», чтобы пройти цепочку.'); }
      root.querySelector('#nx').onclick = function () {
        if (step >= 3 || busy) return;
        var prev = step; step++;
        if (prev >= 0) { busy = true; moveDot(root, [[xs[prev] + 180, 110], [xs[step], 110]], 400, function () { busy = false; show(); }); } else show();
      };
      root.querySelector('#rs').onclick = function () { step = -1; show(); };
    }
  });

  // ---------- 6. Клиент ↔ сервер ----------
  D.push({
    id: 'client', group: 'ОС и сеть', icon: '⇄', match: ['клиент'],
    title: 'Клиент ↔ сервер',
    short: 'Клиент просит, сервер отвечает. Сервер — это роль, а не «особо мощный компьютер».',
    render: function (root) {
      var EX = [
        { n: 'Браузер ↔ YouTube', c: ['Браузер', 'на твоём ПК'], s: ['YouTube', 'в дата-центре'], q: 'дай видео', a: 'вот видео', t: 'Браузер — клиент, серверы YouTube отвечают через интернет.' },
        { n: 'Программа ↔ Ollama', c: ['Программа', 'на твоём ПК'], s: ['Ollama', 'тоже на твоём ПК!'], q: 'вопрос модели', a: 'ответ модели', t: '⚠ Ollama на домашнем ПК — тоже сервер: она ждёт запросов и отвечает. Сервер — это роль.' },
        { n: 'Claude ↔ Anthropic', c: ['Приложение Claude', 'на твоём ПК'], s: ['Серверы Anthropic', 'в дата-центре'], q: 'твоё сообщение', a: 'ответ Claude', t: 'Ты пишешь в чат: приложение — клиент, серверы Anthropic — сервер.' }
      ];
      var cur = 0, busy = false;
      function draw() {
        var e = EX[cur];
        root.innerHTML = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><div class="chips">' +
          EX.map(function (x, i) { return '<button class="chip' + (i === cur ? ' on' : '') + '" data-i="' + i + '">' + esc(x.n) + '</button>'; }).join('') +
          '</div><button class="btn primary small" id="go">▶ Отправить запрос</button></div>' +
          svg(900, 260,
            box('c', 60, 80, 240, 100, e.c[0], e.c[1]) + box('s', 600, 80, 240, 100, e.s[0], e.s[1]) +
            label(180, 60, 'КЛИЕНТ — просит', 's-ta') + label(720, 60, 'СЕРВЕР — ждёт и отвечает', 's-ta') +
            line(304, 110, 596, 110) + label(450, 100, 'запрос: «' + e.q + '»', 's-ts') +
            line(596, 150, 304, 150) + label(450, 172, 'ответ: «' + e.a + '»', 's-ts')) +
          '<div class="diagram-note">' + esc(e.t).replace('⚠', '<b>⚠</b>') + '</div>';
        root.querySelectorAll('.chip').forEach(function (c) { c.onclick = function () { if (!busy) { cur = +c.getAttribute('data-i'); draw(); } }; });
        root.querySelector('#go').onclick = function () {
          if (busy) return; busy = true; hot(root, ['c']);
          moveDot(root, [[304, 110], [596, 110]], 900, function () {
            hot(root, ['s']);
            setTimeout(function () { moveDot(root, [[596, 150], [304, 150]], 900, function () { hot(root, ['c']); busy = false; }); }, 350);
          });
        };
      }
      draw();
    }
  });

  window.DIAGRAMS = D;
})();
