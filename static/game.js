(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const canvas = $("game"), ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;

  const ROWS = 5, COLS = 8, CELL = 2, STEP = 10, DROP = 18;
  const AW = 11 * CELL, AH = 8 * CELL;
  const COLORS = ["#ff4d6d", "#ff9f1c", "#ffd60a", "#4cc9f0", "#80ed99"];
  const SPRITES = [
    ["00100000100","00010001000","00111111100","01101110110","11111111111","10111111101","10100000101","00011011000"],
    ["00100000100","10010001001","10111111101","11101110111","11111111111","01111111110","00100000100","01000000010"],
  ];

  const keys = { left: false, right: false, fire: false };
  let g, last = 0, best = 0;
  try { best = Number(localStorage.getItem("si-best")) || 0; } catch (_) {}

  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function updateHud() {
    $("score").textContent = g.score;
    $("lives").textContent = g.lives;
    $("level").textContent = g.level;
    $("best").textContent = best;
  }

  function makeBarriers() {
    const cells = [];
    for (let b = 0; b < 4; b++) {
      const bx = 50 + b * 110;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) {
        if (r === 3 && c >= 3 && c <= 4) continue;
        cells.push({ x: bx + c * 10, y: 470 + r * 10, w: 10, h: 10 });
      }
    }
    return cells;
  }

  function startWave() {
    g.aliens = [];
    const yOff = Math.min(g.level - 1, 5) * 12;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      g.aliens.push({ x: 40 + c * 44, y: 50 + yOff + r * 32, row: r });
    }
    g.total = ROWS * COLS;
    g.dir = 1; g.stepClock = 0; g.flip = 0; g.shotClock = 1;
    g.barriers = makeBarriers();
    g.bullet = null; g.enemy = [];
    updateHud();
  }

  function newGame() {
    g = { score: 0, lives: 3, level: 1, over: false, paused: true, cool: 0,
          player: { x: W / 2 - 15, y: H - 36, w: 30, h: 16 } };
    startWave();
  }

  function stepAliens() {
    if (!g.aliens.length) return;
    const xs = g.aliens.map((a) => a.x);
    const minX = Math.min(...xs), maxX = Math.max(...xs) + AW;
    if ((g.dir > 0 && maxX + STEP > W - 6) || (g.dir < 0 && minX - STEP < 6)) {
      g.aliens.forEach((a) => (a.y += DROP));
      g.dir *= -1;
    } else {
      g.aliens.forEach((a) => (a.x += STEP * g.dir));
    }
    g.flip ^= 1;
  }

  function endGame() {
    if (g.over) return;
    g.over = true;
    if (g.score > best) {
      best = g.score;
      try { localStorage.setItem("si-best", best); } catch (_) {}
    }
    updateHud();
    $("title").textContent = "Game over";
    $("msg").textContent = `Final score: ${g.score}`;
    $("save").hidden = g.score === 0;
    $("startBtn").textContent = "Play again";
    $("overlay").hidden = false;
    loadBoard();
  }

  function collisions() {
    if (g.bullet) {
      const i = g.aliens.findIndex((a) => hit(g.bullet, { x: a.x, y: a.y, w: AW, h: AH }));
      if (i > -1) {
        g.score += (ROWS - g.aliens[i].row) * 10;
        g.aliens.splice(i, 1);
        g.bullet = null;
      } else {
        const j = g.barriers.findIndex((c) => hit(g.bullet, c));
        if (j > -1) { g.barriers.splice(j, 1); g.bullet = null; }
      }
    }
    g.enemy = g.enemy.filter((b) => {
      if (b.y > H) return false;
      const j = g.barriers.findIndex((c) => hit(b, c));
      if (j > -1) { g.barriers.splice(j, 1); return false; }
      if (hit(b, g.player)) {
        g.lives--;
        if (g.lives <= 0) endGame();
        return false;
      }
      return true;
    });
    for (const a of g.aliens) {
      const r = { x: a.x, y: a.y, w: AW, h: AH };
      g.barriers = g.barriers.filter((c) => !hit(r, c));
      if (hit(r, g.player) || a.y + AH >= g.player.y) { endGame(); break; }
    }
    updateHud();
  }

  function update(dt) {
    if (g.paused || g.over) return;
    const p = g.player;
    p.x += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 280 * dt;
    p.x = Math.max(8, Math.min(W - 8 - p.w, p.x));

    g.cool -= dt;
    if (keys.fire && !g.bullet && g.cool <= 0) {
      g.bullet = { x: p.x + p.w / 2 - 1.5, y: p.y - 10, w: 3, h: 10 };
      g.cool = 0.15;
    }
    if (g.bullet) {
      g.bullet.y -= 520 * dt;
      if (g.bullet.y + g.bullet.h < 0) g.bullet = null;
    }

    const alive = g.aliens.length;
    const interval = Math.max(0.05, (0.85 - 0.07 * (g.level - 1)) * (alive / g.total) + 0.04);
    g.stepClock += dt;
    if (g.stepClock >= interval) { g.stepClock = 0; stepAliens(); }

    g.shotClock -= dt;
    if (g.shotClock <= 0 && alive) {
      const a = g.aliens[Math.floor(Math.random() * alive)];
      g.enemy.push({ x: a.x + AW / 2 - 2, y: a.y + AH, w: 4, h: 10 });
      g.shotClock = Math.max(0.35, 1.1 - 0.08 * g.level) * (0.5 + Math.random());
    }
    g.enemy.forEach((b) => (b.y += (200 + 20 * g.level) * dt));

    collisions();
    if (!g.over && !g.aliens.length) { g.level++; g.score += 100; startWave(); }
  }

  function drawSprite(x, y, rows, color) {
    ctx.fillStyle = color;
    rows.forEach((row, ry) => {
      for (let cx = 0; cx < row.length; cx++) {
        if (row[cx] === "1") ctx.fillRect(x + cx * CELL, y + ry * CELL, CELL, CELL);
      }
    });
  }

  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#4ade80";
    g.barriers.forEach((c) => ctx.fillRect(c.x, c.y, c.w - 1, c.h - 1));
    g.aliens.forEach((a) => drawSprite(a.x, a.y, SPRITES[g.flip], COLORS[a.row]));
    const p = g.player;
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(p.x, p.y + 6, p.w, 10);
    ctx.fillRect(p.x + p.w / 2 - 3, p.y, 6, 8);
    if (g.bullet) { ctx.fillStyle = "#fff"; ctx.fillRect(g.bullet.x, g.bullet.y, g.bullet.w, g.bullet.h); }
    ctx.fillStyle = "#ff4d6d";
    g.enemy.forEach((b) => ctx.fillRect(b.x, b.y, b.w, b.h));
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, H - 12, W, 2);
  }

  function frame(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0);
    last = ts;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ----- leaderboard (Flask API) -----
  async function loadBoard() {
    try {
      const rows = await (await fetch("/api/scores")).json();
      const ol = $("board");
      ol.replaceChildren();
      rows.forEach((s) => {
        const li = document.createElement("li");
        li.textContent = `${s.name} — ${s.score}`;
        ol.appendChild(li);
      });
    } catch (_) {}
  }

  async function saveScore() {
    const name = $("name").value.trim().slice(0, 12) || "Anon";
    try {
      await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, score: g.score }),
      });
    } catch (_) {}
    $("save").hidden = true;
    loadBoard();
  }

  // ----- input -----
  function start() {
    $("overlay").hidden = true;
    newGame();
    g.paused = false;
  }

  const keyMap = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "fire" };
  const typing = () => document.activeElement === $("name");

  addEventListener("keydown", (e) => {
    if (typing()) return;
    if (keyMap[e.code]) { keys[keyMap[e.code]] = true; e.preventDefault(); }
    if (e.code === "Enter" && (g.paused || g.over)) start();
  });
  addEventListener("keyup", (e) => {
    if (keyMap[e.code]) keys[keyMap[e.code]] = false;
  });

  [["btnLeft", "left"], ["btnRight", "right"], ["btnFire", "fire"]].forEach(([id, k]) => {
    const el = $(id);
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); keys[k] = true; });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
      el.addEventListener(ev, () => (keys[k] = false)));
  });

  $("startBtn").addEventListener("click", start);
  $("saveBtn").addEventListener("click", saveScore);

  newGame();
  loadBoard();
  requestAnimationFrame(frame);
})();
