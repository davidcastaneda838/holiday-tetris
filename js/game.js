/* ============================================================
   HOLIDAY TETRIS — game.js
   Core game logic, rendering and input.
   ============================================================ */
(() => {
  "use strict";

  const A = AudioEngine;

  /* ==================== constants ==================== */

  const COLS = 10, ROWS = 24, HIDDEN = 4, VIS = 20;
  const CELL = 30, W = COLS * CELL, H = VIS * CELL;
  const SPR_PAD = 8, SPR_SIZE = CELL + SPR_PAD * 2;

  const LOCK_DELAY = 500;   // ms before a grounded piece locks
  const MAX_RESETS = 15;    // max lock-delay resets per piece
  const DAS = 160;          // ms before auto-repeat kicks in
  const ARR = 40;           // ms between auto-repeat moves
  const SOFT_ARR = 45;      // ms between soft-drop steps
  const CLEAR_MS = 380;     // line-clear flash duration

  const COLORS = {
    I: "#8ecae6", O: "#ffd166", T: "#c9184a",
    S: "#2bb673", Z: "#ff5d8f", J: "#4361ee", L: "#ff9f45",
  };

  // difficulty presets: gravity "progression" = classic level curve, a number = fixed ms per row
  const MODES = {
    marathon: { name: "MARATHON", gravity: "progression", level: 1, desc: "Endless survival — the speed rises every 10 lines. Ranked by score." },
    sprint:   { name: "SPRINT 40", gravity: 250, level: 1, desc: "Clear 40 lines as fast as you can. Ranked by time." },
    ultra:    { name: "ULTRA", gravity: 400, level: 3, desc: "3:00 on the clock — stack the biggest score you can at a fixed speed." },
  };
  const SPRINT_LINES = 40;
  const ULTRA_MS = 180000;
  const MODE_ORDER = ["marathon", "sprint", "ultra"];

  const SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
    O: [[1, 1], [1, 1]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  };

  // SRS wall-kick tables, y inverted for screen coordinates (y grows down)
  const KICKS = {
    JLSTZ: {
      "0>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
      "1>0": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
      "1>2": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
      "2>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
      "2>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
      "3>2": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
      "3>0": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
      "0>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    },
    I: {
      "0>1": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
      "1>0": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
      "1>2": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
      "2>1": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
      "2>3": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
      "3>2": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
      "3>0": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
      "0>3": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    },
  };

  /* ==================== DOM ==================== */

  const $ = (id) => document.getElementById(id);
  const stage = $("stage");
  const scoreEl = $("scoreVal"), levelEl = $("levelVal");
  const linesEl = $("linesVal"), comboEl = $("comboVal"), soundEl = $("soundBox");
  const ovTitle = $("ovTitle"), ovPause = $("ovPause"), ovOver = $("ovOver");
  const fScore = $("fScore"), fHigh = $("fHigh"), fLines = $("fLines");
  const fLevel = $("fLevel"), fTime = $("fTime"), fPieces = $("fPieces");
  const fScoreLabel = $("fScoreLabel"), goTitle = $("goTitle");
  const recordMsg = $("recordMsg"), pieceCountsEl = $("pieceCounts");
  const bestVal = $("bestVal"), timeLabel = $("timeLabel"), timeVal = $("timeVal");
  const rankTitle = $("rankTitle"), rankList = $("rankList"), modeDesc = $("modeDesc");
  const nameEntryEl = $("nameEntry"), nameInput = $("nameInput");
  const modeBtns = Array.from(document.querySelectorAll(".mode-btn"));

  function setupCanvas(canvas, w, h) {
    const d = window.devicePixelRatio || 1;
    canvas.width = w * d;
    canvas.height = h * d;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const g = canvas.getContext("2d");
    g.scale(d, d);
    return g;
  }

  const bctx = setupCanvas($("board"), W, H);
  const hctx = setupCanvas($("holdCanvas"), 96, 96);
  const nctx = setupCanvas($("nextCanvas"), 96, 330);

  /* ==================== pre-rendered graphics ==================== */

  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // block sprite with a baked-in glow, like a bauble catching the firelight
  function makeSprite(color) {
    const d = window.devicePixelRatio || 1;
    const s = document.createElement("canvas");
    s.width = SPR_SIZE * d;
    s.height = SPR_SIZE * d;
    const g = s.getContext("2d");
    g.scale(d, d);

    const x = SPR_PAD + 0.5, y = SPR_PAD + 0.5, w = CELL - 1;
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.fillStyle = color;
    rrect(g, SPR_PAD + 1, SPR_PAD + 1, CELL - 2, CELL - 2, 5);
    g.fill();
    g.shadowBlur = 0;

    const grad = g.createLinearGradient(x, y, x + w, y + w);
    grad.addColorStop(0, "rgba(255,255,255,.5)");
    grad.addColorStop(0.35, "rgba(255,255,255,.06)");
    grad.addColorStop(1, "rgba(0,0,0,.38)");
    g.fillStyle = grad;
    rrect(g, x, y, w, w, 5);
    g.fill();

    g.strokeStyle = "rgba(255,255,255,.75)";
    g.lineWidth = 1.5;
    rrect(g, x + 1, y + 1, w - 2, w - 2, 4);
    g.stroke();
    return s;
  }

  const sprites = {};
  for (const t of Object.keys(COLORS)) sprites[t] = makeSprite(COLORS[t]);

  // static board background (grid + subtle glow)
  const bg = document.createElement("canvas");
  {
    const d = window.devicePixelRatio || 1;
    bg.width = W * d;
    bg.height = H * d;
    const g = bg.getContext("2d");
    g.scale(d, d);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#0a1c28");
    grad.addColorStop(1, "#0e2a3c");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(W / 2, H * 0.3, 20, W / 2, H * 0.3, W * 0.8);
    rg.addColorStop(0, "rgba(255,209,102,.07)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(168,216,234,.09)";
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= COLS; x++) { g.moveTo(x * CELL + 0.5, 0); g.lineTo(x * CELL + 0.5, H); }
    for (let y = 0; y <= VIS; y++) { g.moveTo(0, y * CELL + 0.5); g.lineTo(W, y * CELL + 0.5); }
    g.stroke();
  }

  /* ==================== game state ==================== */

  let grid, cur, hold, holdUsed, bag, queue;
  let score, lines, level, combo, b2b;
  let mode = localStorage.getItem("holiday-tetris-mode");
  if (!MODES[mode]) mode = "marathon";
  let awaitingName = false, pendingEntry = null;
  let state = "title"; // title | playing | clearing | paused | over
  let stateBeforePause = "playing";
  let gravAcc = 0, lockTimer = 0, lockResets = 0, lowestY = -1;
  let clearRows = [], clearTimer = 0;
  let lastRot = false, lastKick = -1;
  let particles = [], popups = [];
  let stats, playTime, newRecord;
  let softT = 0;
  const input = { left: false, right: false, down: false, dir: 0, das: 0, arr: 0 };
  let glitchTO = null, shakeTO = null;

  /* ==================== leaderboard ==================== */

  function loadLB() {
    try {
      const lb = JSON.parse(localStorage.getItem("holiday-tetris-scores")) || {};
      for (const m of MODE_ORDER) if (!Array.isArray(lb[m])) lb[m] = [];
      return lb;
    } catch (err) {
      return { marathon: [], sprint: [], ultra: [] };
    }
  }

  function saveLB(lb) { localStorage.setItem("holiday-tetris-scores", JSON.stringify(lb)); }

  function entryValue(e) { return mode === "sprint" ? e.t : e.s; }

  // does `a` rank above `b`? (score: higher wins — time: lower wins)
  function betterThan(a, b) { return mode === "sprint" ? a < b : a > b; }

  function rankOf(value) { // where would `value` land in the current top 10? -1 = doesn't qualify
    const list = loadLB()[mode];
    for (let i = 0; i < list.length; i++) {
      if (betterThan(value, entryValue(list[i]))) return i;
    }
    return list.length < 10 ? list.length : -1;
  }

  function fmtTimeMs(ms) {
    const t = Math.max(0, ms);
    const m = Math.floor(t / 60000);
    const s = Math.floor((t % 60000) / 1000);
    const c = Math.floor((t % 1000) / 10);
    return m + ":" + String(s).padStart(2, "0") + "." + String(c).padStart(2, "0");
  }

  // the current mode's best, formatted (null when empty)
  function fmtBest() {
    const list = loadLB()[mode];
    if (!list.length) return null;
    return mode === "sprint" ? fmtTimeMs(list[0].t) : list[0].s.toLocaleString("en-US");
  }

  function updateBest() {
    if (mode === "sprint" || typeof score !== "number") {
      bestVal.textContent = fmtBest() || "—";
      return;
    }
    const list = loadLB()[mode];
    bestVal.textContent = Math.max(list.length ? list[0].s : 0, score).toLocaleString("en-US");
  }

  function renderRanks(highlight = -1) {
    rankTitle.textContent = "TOP 10 — " + MODES[mode].name;
    const list = loadLB()[mode];
    if (!list.length) {
      rankList.innerHTML = `<li class="empty">— NO SCORES YET —</li>`;
      return;
    }
    rankList.innerHTML = list.map((e, i) => {
      const val = mode === "sprint" ? fmtTimeMs(e.t) : e.s.toLocaleString("en-US");
      return `<li class="${i === highlight ? "new" : ""}"><span>${i + 1}</span><b>${e.n}</b><span class="val">${val}</span></li>`;
    }).join("");
  }

  function selectMode(m) {
    mode = m;
    localStorage.setItem("holiday-tetris-mode", m);
    for (const b of modeBtns) b.classList.toggle("selected", b.dataset.mode === m);
    modeDesc.textContent = MODES[m].desc;
    timeLabel.textContent = m === "ultra" ? "TIME LEFT" : "TIME";
    renderRanks();
    updateBest();
  }

  function cycleMode(dir) {
    const i = MODE_ORDER.indexOf(mode);
    selectMode(MODE_ORDER[(i + dir + MODE_ORDER.length) % MODE_ORDER.length]);
  }

  /* ==================== helpers ==================== */

  function rotCW(m) { const n = m.length; return m.map((row, r) => row.map((_, c) => m[n - 1 - c][r])); }
  function rotCCW(m) { const n = m.length; return m.map((row, r) => row.map((_, c) => m[c][n - 1 - r])); }

  function fits(m, x, y) {
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m.length; c++) {
        if (!m[r][c]) continue;
        const bx = x + c, by = y + r;
        if (bx < 0 || bx >= COLS || by >= ROWS) return false;
        if (by >= 0 && grid[by][bx]) return false;
      }
    }
    return true;
  }

  const canMove = (dx, dy) => cur && fits(cur.m, cur.x + dx, cur.y + dy);

  function newPiece(type) {
    const m = SHAPES[type].map((r) => r.slice());
    return { type, m, x: Math.floor((COLS - m.length) / 2), y: 2, s: 0 };
  }

  function draw() { // 7-bag randomizer
    if (!bag.length) {
      bag = ["I", "J", "L", "O", "S", "T", "Z"];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop();
  }

  function fillQueue() { while (queue.length < 6) queue.push(draw()); }

  function tryPlace(p) {
    for (const y of [2, 1, 0]) {
      if (fits(p.m, p.x, y)) { p.y = y; return true; }
    }
    return false;
  }

  function spawnNext() {
    fillQueue();
    const p = newPiece(queue.shift());
    fillQueue();
    if (!tryPlace(p)) { cur = null; endGame("topout"); return; }
    cur = p;
    gravAcc = 0; lockTimer = 0; lockResets = 0;
    lowestY = p.y; lastRot = false;
    drawNext();
  }

  /* ==================== name entry ==================== */

  function commitName() {
    if (!awaitingName || !pendingEntry) return;
    const n = (nameInput.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "AAA";
    pendingEntry.n = n;
    const value = entryValue(pendingEntry);
    const list = loadLB()[mode];
    let idx = list.length;
    for (let i = 0; i < list.length; i++) {
      if (betterThan(value, entryValue(list[i]))) { idx = i; break; }
    }
    list.splice(idx, 0, pendingEntry);
    if (list.length > 10) list.length = 10;
    const lb = loadLB();
    lb[mode] = list;
    saveLB(lb);
    awaitingName = false;
    pendingEntry = null;
    nameEntryEl.classList.add("hidden");
    nameInput.blur();
    renderRanks(idx);
    updateBest();
    fHigh.textContent = fmtBest() || (mode === "sprint" ? "—" : "0");
  }

  /* ==================== movement ==================== */

  function shift(dx) {
    if (!cur) return false;
    const grounded = !canMove(0, 1);
    if (fits(cur.m, cur.x + dx, cur.y)) {
      cur.x += dx;
      lastRot = false;
      if (grounded && lockResets < MAX_RESETS) { lockTimer = 0; lockResets++; }
      A.sfx.move();
      return true;
    }
    return false;
  }

  function rotate(dir) {
    if (!cur || cur.type === "O") return;
    const from = cur.s;
    const to = (from + dir + 4) % 4;
    const rm = dir > 0 ? rotCW(cur.m) : rotCCW(cur.m);
    const table = cur.type === "I" ? KICKS.I : KICKS.JLSTZ;
    const kicks = table[from + ">" + to] || [[0, 0]];
    const grounded = !canMove(0, 1);
    for (let i = 0; i < kicks.length; i++) {
      const [kx, ky] = kicks[i];
      if (fits(rm, cur.x + kx, cur.y + ky)) {
        cur.m = rm;
        cur.x += kx;
        cur.y += ky;
        cur.s = to;
        lastRot = true;
        lastKick = i;
        if (grounded && lockResets < MAX_RESETS) { lockTimer = 0; lockResets++; }
        A.sfx.rotate();
        return true;
      }
    }
    return false;
  }

  function hardDrop() {
    if (!cur) return;
    let n = 0;
    while (canMove(0, 1)) { cur.y++; n++; }
    if (n) {
      score += n * 2;
      lastRot = false;
      if (cur.y > lowestY) lowestY = cur.y;
    }
    A.sfx.hardDrop();
    stage.classList.remove("shake");
    void stage.offsetWidth; // restart the animation
    stage.classList.add("shake");
    clearTimeout(shakeTO);
    shakeTO = setTimeout(() => stage.classList.remove("shake"), 200);
    lockPiece(true);
  }

  function holdPiece() {
    if (!cur || holdUsed || state !== "playing") return;
    A.sfx.hold();
    const t = cur.type;
    if (hold) {
      const p = newPiece(hold);
      hold = t;
      if (!tryPlace(p)) { cur = null; endGame("topout"); return; }
      cur = p;
      gravAcc = 0; lockTimer = 0; lockResets = 0;
      lowestY = p.y; lastRot = false;
    } else {
      hold = t;
      spawnNext();
    }
    holdUsed = true;
    drawHold();
  }

  /* ==================== locking & scoring ==================== */

  function lockPiece(hard = false) {
    if (!cur) return;
    const p = cur;

    // --- T-spin detection (3-corner rule, checked before stamping) ---
    let spin = null;
    if (p.type === "T" && lastRot) {
      const corners = [[0, 0], [2, 0], [0, 2], [2, 2]].map(([dx, dy]) => {
        const bx = p.x + dx, by = p.y + dy;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        return !!grid[by][bx];
      });
      const filled = corners.filter(Boolean).length;
      if (filled >= 3) {
        // front corner pairs per rotation state: [TL,TR,BL,BR]
        const front = { 0: [0, 1], 1: [1, 3], 2: [2, 3], 3: [0, 2] }[p.s];
        const isFull = (corners[front[0]] && corners[front[1]]) || lastKick === 4;
        spin = isFull ? "full" : "mini";
      }
    }

    // --- stamp into grid ---
    for (let r = 0; r < p.m.length; r++) {
      for (let c = 0; c < p.m.length; c++) {
        if (!p.m[r][c]) continue;
        const by = p.y + r, bx = p.x + c;
        if (by < 0) { cur = null; endGame("topout"); return; }
        grid[by][bx] = p.type;
      }
    }
    stats.pieces++;
    stats.counts[p.type]++;

    cur = null;
    holdUsed = false;

    // --- full rows ---
    const rows = [];
    for (let y = 0; y < ROWS; y++) {
      if (grid[y].every((v) => v)) rows.push(y);
    }

    if (rows.length) {
      applyClearScore(rows.length, spin, rows);
      clearRows = rows;
      clearTimer = 0;
      state = "clearing";
    } else {
      if (spin) {
        score += (spin === "full" ? 400 : 100) * level;
        popup(spin === "full" ? "T-SPIN!" : "T-SPIN MINI", COLORS.T, H * 0.35, 18);
        A.sfx.tspin();
      } else {
        combo = -1;
        if (!hard) A.sfx.lock();
      }
      updateHUD();
      spawnNext();
    }
    updateDanger();
  }

  function applyClearScore(n, spin, rows) {
    let pts = { 1: 100, 2: 300, 3: 500, 4: 800 }[n];
    let label = ["", "SINGLE", "DOUBLE", "TRIPLE", "TETRIS!"][n];
    let color = COLORS.I;

    const difficult = n === 4 || !!spin;
    if (spin) {
      const full = { 0: 400, 1: 800, 2: 1200, 3: 1600 };
      const mini = { 0: 100, 1: 200, 2: 400 };
      pts = spin === "full" ? full[n] : mini[n];
      if (pts === undefined) pts = 800 * n; // safety fallback (e.g. 4-line "spin")
      label = (spin === "mini" ? "T-SPIN MINI " : "T-SPIN ") + ["", "SINGLE", "DOUBLE", "TRIPLE"][n];
      color = COLORS.T;
    }

    let b2bHit = false;
    if (difficult && b2b) {
      pts = Math.floor(pts * 1.5);
      b2bHit = true;
    }

    combo++;
    if (combo >= 1) pts += 50 * combo;

    score += pts * level;

    const midY = ((rows.reduce((a, b) => a + b, 0) / rows.length) - HIDDEN + 0.5) * CELL;
    if (n >= 2) popup(label, color, midY, n === 4 ? 22 : 18);
    if (b2bHit) popup("B2B ×1.5", "#ffd166", midY + 26, 14);
    if (combo >= 1) popup("COMBO ×" + combo, "#ff5d8f", midY + 48, 14);

    if (spin) A.sfx.tspin();
    else if (n === 4) A.sfx.tetris();
    else A.sfx.lineClear();

    b2b = difficult;
    lines += n;

    if (MODES[mode].gravity === "progression") {
      const nl = Math.floor(lines / 10) + 1;
      if (nl > level) {
        level = nl;
        popup("LEVEL " + level, "#a8d8ea", H * 0.5, 16);
        A.sfx.levelUp();
      }
    }

    spawnParticles(rows);
    if (n === 4 || (spin && n >= 2)) glitch();
    updateHUD();
  }

  function finishClear() {
    for (const y of clearRows) {
      grid.splice(y, 1);
      grid.unshift(Array(COLS).fill(null));
    }
    // perfect clear easter egg
    if (grid.every((row) => row.every((v) => !v))) {
      score += 1800 * level;
      popup("PERFECT CLEAR!", "#ffd166", H * 0.5, 22);
      A.sfx.tetris();
    }
    clearRows = [];
    state = "playing";
    updateHUD();
    updateDanger();
    if (mode === "sprint" && lines >= SPRINT_LINES) { endGame("goal"); return; }
    spawnNext();
  }

  function endGame(reason) {
    if (state === "over") return;
    state = "over";
    A.stopMusic();
    glitch();
    if (reason === "goal") A.sfx.levelUp();
    else A.sfx.gameOver();

    const t = playTime;
    const value = mode === "sprint" ? t : score;
    const canRank = mode !== "sprint" || reason === "goal"; // topped-out sprint runs don't rank
    const idx = canRank ? rankOf(value) : -1;

    const list = loadLB()[mode];
    const oldTop = list.length ? (mode === "sprint" ? list[0].t : list[0].s) : null;
    newRecord = canRank && (oldTop === null || betterThan(value, oldTop));

    goTitle.textContent = reason === "goal" ? "40 LINES!" : reason === "timeout" ? "TIME UP" : "GAME OVER";
    recordMsg.textContent = mode === "sprint" ? "★ NEW BEST TIME ★" : "★ NEW HIGH SCORE ★";
    recordMsg.classList.toggle("hidden", !newRecord);

    fScoreLabel.textContent = mode === "sprint" ? "Time" : "Score";
    fScore.textContent = mode === "sprint" ? fmtTimeMs(t) : score.toLocaleString("en-US");
    fHigh.textContent = fmtBest() || (mode === "sprint" ? "—" : "0");
    fLines.textContent = lines;
    fLevel.textContent = level;
    fTime.textContent = fmtTime(t);
    fPieces.textContent = stats.pieces;

    // name entry for qualifying runs
    if (idx >= 0) {
      pendingEntry = { n: "", s: score, t, l: lines, lv: level };
      awaitingName = true;
      nameEntryEl.classList.remove("hidden");
      nameInput.value = "";
    } else {
      awaitingName = false;
      pendingEntry = null;
      nameEntryEl.classList.add("hidden");
    }

    pieceCountsEl.innerHTML = Object.keys(COLORS)
      .map((t) => `<span class="chip"><b style="color:${COLORS[t]}">${t}</b><span>×${stats.counts[t]}</span></span>`)
      .join("");
    updateTime();
    setTimeout(() => { if (state === "over") show(ovOver); }, 650);
  }

  /* ==================== flow control ==================== */

  function show(el) { el.classList.remove("hidden"); }
  function hide(el) { el.classList.add("hidden"); }

  function startGame() {
    A.unlock();
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    hold = null;
    holdUsed = false;
    bag = [];
    queue = [];
    score = 0;
    lines = 0;
    level = MODES[mode].level;
    combo = -1;
    b2b = false;
    playTime = 0;
    newRecord = false;
    particles = [];
    popups = [];
    clearRows = [];
    stats = { pieces: 0, counts: { I: 0, O: 0, T: 0, S: 0, Z: 0, J: 0, L: 0 } };
    input.left = input.right = input.down = false;
    input.dir = 0; input.das = 0; input.arr = 0;

    if (awaitingName) commitName(); // don't lose a pending entry
    hide(ovTitle); hide(ovPause); hide(ovOver);
    hide(nameEntryEl);
    awaitingName = false;
    pendingEntry = null;
    state = "playing";
    timeLabel.textContent = mode === "ultra" ? "TIME LEFT" : "TIME";
    timeVal.textContent = mode === "ultra" ? fmtTime(ULTRA_MS) : "00:00";
    spawnNext();
    drawHold();
    renderRanks(); // clear any highlight from the previous game
    updateHUD();
    updateDanger();
    A.startMusic();
  }

  function togglePause() {
    if (state === "playing" || state === "clearing") {
      stateBeforePause = state;
      state = "paused";
      show(ovPause);
      A.stopMusic();
    } else if (state === "paused") {
      state = stateBeforePause;
      hide(ovPause);
      A.startMusic();
    }
  }

  function toggleMute() {
    A.setMuted(!A.muted);
    updateSoundBox();
  }

  function updateSoundBox() {
    soundEl.textContent = A.muted ? "[M] SOUND: OFF" : "[M] SOUND: ON";
    soundEl.classList.toggle("muted", A.muted);
  }

  /* ==================== HUD ==================== */

  function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }

  function updateHUD() {
    scoreEl.textContent = score.toLocaleString("en-US");
    levelEl.textContent = level;
    linesEl.textContent = mode === "sprint" ? lines + "/" + SPRINT_LINES : lines;
    comboEl.textContent = combo >= 1 ? "×" + combo : "—";
    comboEl.classList.toggle("hot", combo >= 1);
    updateBest();
  }

  function updateDanger() {
    const hot = state !== "title" && state !== "over" &&
      grid.slice(HIDDEN, HIDDEN + 3).some((row) => row.some((v) => v));
    stage.classList.toggle("danger", hot);
  }

  /* ==================== FX ==================== */

  function popup(text, color, y, size) {
    popups.push({ text, color, y, size, life: 1.2, max: 1.2 });
  }

  function spawnParticles(rows) {
    for (const y of rows) {
      for (let x = 0; x < COLS; x++) {
        const t = grid[y][x];
        const color = t ? COLORS[t] : "#ffffff";
        for (let k = 0; k < 2; k++) {
          particles.push({
            x: x * CELL + CELL / 2,
            y: (y - HIDDEN) * CELL + CELL / 2,
            vx: (Math.random() - 0.5) * 160,
            vy: -60 - Math.random() * 180,
            life: 0.4 + Math.random() * 0.5,
            max: 0.9,
            size: 2 + Math.random() * 3,
            color,
          });
        }
      }
    }
    if (particles.length > 240) particles.splice(0, particles.length - 240);
  }

  function glitch() {
    stage.classList.remove("glitch");
    void stage.offsetWidth;
    stage.classList.add("glitch");
    clearTimeout(glitchTO);
    glitchTO = setTimeout(() => stage.classList.remove("glitch"), 450);
  }

  function updateFx(dt) {
    const s = dt / 1000;
    for (const p of particles) {
      p.vy += 600 * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.life -= s;
    }
    particles = particles.filter((p) => p.life > 0);
    for (const p of popups) { p.life -= s; p.y -= 26 * s; }
    popups = popups.filter((p) => p.life > 0);
  }

  /* ==================== update loop ==================== */

  function gravityMs() {
    if (typeof MODES[mode].gravity === "number") return MODES[mode].gravity;
    return Math.max(8, Math.pow(0.8 - (level - 1) * 0.007, level - 1) * 1000);
  }

  function stepGravity(dt) {
    const stepMs = gravityMs();
    gravAcc += dt;
    while (gravAcc >= stepMs) {
      gravAcc -= stepMs;
      if (canMove(0, 1)) {
        cur.y++;
        lastRot = false;
        if (cur.y > lowestY) { lowestY = cur.y; lockResets = 0; }
      }
    }
  }

  function handleSoft(dt) {
    if (input.down && cur) {
      softT += dt;
      while (softT >= SOFT_ARR) {
        softT -= SOFT_ARR;
        if (canMove(0, 1)) {
          cur.y++;
          score += 1;
          lastRot = false;
          if (cur.y > lowestY) { lowestY = cur.y; lockResets = 0; }
        } else break;
      }
    } else softT = 0;
  }

  function handleDAS(dt) {
    if (input.dir !== 0) {
      input.das += dt;
      if (input.das >= DAS) {
        input.arr += dt;
        while (input.arr >= ARR) {
          input.arr -= ARR;
          if (!shift(input.dir)) break;
        }
      }
    } else {
      input.das = 0;
      input.arr = 0;
    }
  }

  function updateTime() {
    if (mode === "ultra") timeVal.textContent = fmtTime(Math.max(0, ULTRA_MS - playTime));
    else if (mode === "sprint") timeVal.textContent = fmtTimeMs(playTime);
    else timeVal.textContent = fmtTime(playTime);
  }

  function update(dt) {
    if (state === "playing" || state === "clearing") {
      playTime += dt;
      if (mode === "ultra" && playTime >= ULTRA_MS) { endGame("timeout"); return; }
      updateTime();
    }
    if (state === "playing") {
      handleDAS(dt);
      stepGravity(dt);
      handleSoft(dt);
      if (cur && !canMove(0, 1)) {
        lockTimer += dt;
        if (lockTimer >= LOCK_DELAY || lockResets >= MAX_RESETS) lockPiece();
      } else if (cur) {
        lockTimer = 0;
      }
    } else if (state === "clearing") {
      clearTimer += dt;
      if (clearTimer >= CLEAR_MS) finishClear();
    }
    if (state !== "paused") updateFx(dt);
  }

  /* ==================== rendering ==================== */

  function drawCell(g, type, x, y, cell) {
    const pad = SPR_PAD * (cell / CELL);
    const size = cell + pad * 2;
    g.drawImage(sprites[type], x - pad, y - pad, size, size);
  }

  function bounds(m) {
    let minR = 9, maxR = -1, minC = 9, maxC = -1;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m.length; c++) {
        if (!m[r][c]) continue;
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
    return { minR, maxR, minC, maxC };
  }

  function drawMini(g, type, slotX, slotY, slotW, slotH, cell) {
    const m = SHAPES[type];
    const b = bounds(m);
    const w = (b.maxC - b.minC + 1) * cell;
    const h = (b.maxR - b.minR + 1) * cell;
    const ox = slotX + (slotW - w) / 2 - b.minC * cell;
    const oy = slotY + (slotH - h) / 2 - b.minR * cell;
    for (let r = b.minR; r <= b.maxR; r++) {
      for (let c = b.minC; c <= b.maxC; c++) {
        if (m[r][c]) drawCell(g, type, ox + c * cell, oy + r * cell, cell);
      }
    }
  }

  function drawHold() {
    hctx.clearRect(0, 0, 96, 96);
    if (hold) drawMini(hctx, hold, 0, 0, 96, 96, 20);
  }

  function drawNext() {
    nctx.clearRect(0, 0, 96, 330);
    const slotH = 66;
    for (let i = 0; i < 5 && i < queue.length; i++) {
      drawMini(nctx, queue[i], 0, i * slotH, 96, slotH, 20);
      if (i > 0) {
        nctx.strokeStyle = "rgba(168,216,234,.14)";
        nctx.beginPath();
        nctx.moveTo(10, i * slotH + 0.5);
        nctx.lineTo(86, i * slotH + 0.5);
        nctx.stroke();
      }
    }
  }

  function render(now) {
    bctx.clearRect(0, 0, W, H);
    bctx.drawImage(bg, 0, 0, W, H);

    // locked stack
    for (let y = HIDDEN; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = grid[y][x];
        if (t) drawCell(bctx, t, x * CELL, (y - HIDDEN) * CELL, CELL);
      }
    }

    // line-clear flash
    if (state === "clearing") {
      const p = clearTimer / CLEAR_MS;
      bctx.fillStyle = "#ffffff";
      bctx.globalAlpha = Math.max(0, 1 - p) * (0.55 + 0.45 * Math.sin(now / 25));
      for (const y of clearRows) bctx.fillRect(0, (y - HIDDEN) * CELL, W, CELL);
      bctx.globalAlpha = 1;
    }

    // ghost + active piece
    if (cur && state === "playing") {
      let gy = cur.y;
      while (fits(cur.m, cur.x, gy + 1)) gy++;
      if (gy > cur.y) {
        bctx.strokeStyle = COLORS[cur.type];
        bctx.globalAlpha = 0.4;
        bctx.lineWidth = 1.5;
        for (let r = 0; r < cur.m.length; r++) {
          for (let c = 0; c < cur.m.length; c++) {
            if (!cur.m[r][c] || gy + r < HIDDEN) continue;
            bctx.strokeRect((cur.x + c) * CELL + 2.5, (gy + r - HIDDEN) * CELL + 2.5, CELL - 5, CELL - 5);
          }
        }
        bctx.globalAlpha = 0.08;
        for (let r = 0; r < cur.m.length; r++) {
          for (let c = 0; c < cur.m.length; c++) {
            if (!cur.m[r][c] || gy + r < HIDDEN) continue;
            bctx.fillRect((cur.x + c) * CELL + 2, (gy + r - HIDDEN) * CELL + 2, CELL - 4, CELL - 4);
          }
        }
        bctx.globalAlpha = 1;
      }
      for (let r = 0; r < cur.m.length; r++) {
        for (let c = 0; c < cur.m.length; c++) {
          if (!cur.m[r][c]) continue;
          drawCell(bctx, cur.type, (cur.x + c) * CELL, (cur.y + r - HIDDEN) * CELL, CELL);
        }
      }
    }

    // particles (additive glow)
    if (particles.length) {
      bctx.save();
      bctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        bctx.globalAlpha = Math.max(0, p.life / p.max);
        bctx.fillStyle = p.color;
        bctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      bctx.restore();
      bctx.globalAlpha = 1;
    }

    // popups
    for (const p of popups) {
      const a = Math.min(1, p.life / (p.max * 0.6));
      bctx.globalAlpha = a;
      bctx.font = `700 ${p.size}px "Mountains of Christmas", monospace`;
      bctx.textAlign = "center";
      bctx.shadowColor = p.color;
      bctx.shadowBlur = 14;
      bctx.fillStyle = "#ffffff";
      bctx.fillText(p.text, W / 2, p.y);
      bctx.shadowBlur = 0;
      bctx.globalAlpha = 1;
    }
  }

  /* ==================== input ==================== */

  window.addEventListener("keydown", (e) => {
    const k = e.code;
    // while the name field is active, let the browser handle typing
    if (e.target && e.target.id === "nameInput") {
      if (k === "Enter") { e.preventDefault(); commitName(); }
      else if (k === "Escape") nameInput.blur();
      return;
    }
    if (["Space", "ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(k)) e.preventDefault();
    if (e.repeat) return;

    switch (k) {
      case "ArrowLeft":
        if (state === "title") { cycleMode(-1); break; }
        input.left = true; input.dir = -1; input.das = 0; input.arr = 0;
        if (state === "playing") shift(-1);
        break;
      case "ArrowRight":
        if (state === "title") { cycleMode(1); break; }
        input.right = true; input.dir = 1; input.das = 0; input.arr = 0;
        if (state === "playing") shift(1);
        break;
      case "ArrowDown":
        input.down = true; softT = 0;
        break;
      case "ArrowUp":
      case "KeyX":
        if (state === "playing") rotate(1);
        break;
      case "KeyZ":
        if (state === "playing") rotate(-1);
        break;
      case "Space":
        if (state === "playing") hardDrop();
        else if (state === "title" || state === "over") startGame();
        break;
      case "KeyC":
      case "ShiftLeft":
      case "ShiftRight":
        if (state === "playing") holdPiece();
        break;
      case "KeyP":
      case "Escape":
        togglePause();
        break;
      case "KeyM":
        toggleMute();
        break;
      case "Enter":
        if (state === "title" || state === "over") startGame();
        else if (state === "paused") togglePause();
        break;
    }
  });

  window.addEventListener("keyup", (e) => {
    switch (e.code) {
      case "ArrowLeft":
        input.left = false;
        if (input.dir === -1) {
          input.dir = input.right ? 1 : 0;
          input.das = 0; input.arr = 0;
          if (input.dir && state === "playing") shift(1);
        }
        break;
      case "ArrowRight":
        input.right = false;
        if (input.dir === 1) {
          input.dir = input.left ? -1 : 0;
          input.das = 0; input.arr = 0;
          if (input.dir && state === "playing") shift(-1);
        }
        break;
      case "ArrowDown":
        input.down = false;
        break;
    }
  });

  window.addEventListener("blur", () => {
    input.left = input.right = input.down = false;
    input.dir = 0;
    if (state === "playing" || state === "clearing") togglePause();
  });

  $("btnStart").addEventListener("click", (e) => { e.currentTarget.blur(); startGame(); });
  $("btnAgain").addEventListener("click", (e) => { e.currentTarget.blur(); startGame(); });
  $("btnResume").addEventListener("click", (e) => { e.currentTarget.blur(); togglePause(); });
  $("btnSave").addEventListener("click", (e) => { e.currentTarget.blur(); commitName(); });
  for (const b of modeBtns) {
    b.addEventListener("click", () => { b.blur(); selectMode(b.dataset.mode); });
  }
  soundEl.addEventListener("click", toggleMute);

  /* ==================== boot ==================== */

  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  stats = { pieces: 0, counts: { I: 0, O: 0, T: 0, S: 0, Z: 0, J: 0, L: 0 } };
  playTime = 0;
  queue = [];
  bag = [];
  hold = null;
  holdUsed = false;
  score = 0; lines = 0; combo = -1; b2b = false;
  level = MODES[mode].level;

  // migrate the old single high score into the marathon leaderboard
  {
    const oldHigh = parseInt(localStorage.getItem("holiday-tetris-high") || "0", 10) || 0;
    const lb = loadLB();
    if (oldHigh > 0 && !lb.marathon.length) {
      lb.marathon = [{ n: "AAA", s: oldHigh, t: 0, l: 0, lv: 0 }];
      saveLB(lb);
    }
    localStorage.removeItem("holiday-tetris-high");
  }

  selectMode(mode);
  updateSoundBox();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    update(dt);
    render(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

})();
