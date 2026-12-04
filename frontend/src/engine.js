// Casse-briques INFINI, canvas 2D, thème néon. Indépendant de React.
export const W = 800, H = 600;
const TOP = 46;                  // hauteur de la barre HUD
const MAX_LIVES = 3;
const FONT = "'Inter','Segoe UI',system-ui,sans-serif";
const baseSpeed = (w) => Math.min(5.2 + w * 0.45, 11);
const maxSpeed = (w) => Math.min(9 + w * 0.5, 15);

export function createEngine(canvas, levels, onEnd) {
  const ctx = canvas.getContext("2d");
  const S = { st: "ready", wave: 0, score: 0, lives: MAX_LIVES, bricks: [], balls: [], pw: [], parts: [],
              pads: 110, px: W / 2, shake: 0, wide: 0, t: 0, flash: 0 };
  const stars = Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.3, s: Math.random() * 0.3 + 0.05 }));
  const keys = {};
  let AC = null, raf = 0, dead = false;

  const beep = (f, d = 0.06, t = "square", v = 0.04) => {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = t; o.frequency.value = f; g.gain.value = v;
      o.connect(g); g.connect(AC.destination); o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d); o.stop(AC.currentTime + d);
    } catch { /* audio indisponible */ }
  };

  const paddle = { y: H - 34, h: 14 };
  const resetBall = () => { S.balls = [{ x: S.px, y: H - 50, vx: 0, vy: 0, r: 7, stuck: true, trail: [] }]; };

  const load = (w) => {
    S.wave = w;
    const n = levels.length;
    const extraHp = Math.min(Math.floor(w / n), 2);
    S.bricks = levels[w % n].bricks.map((b) => ({
      ...b, hp: b.hp + extraHp, max: b.hp + extraHp, pts: Math.round(b.pts * (1 + 0.25 * w)),
    }));
    S.pw = []; S.parts = []; S.wide = 0; S.pads = 110;
    resetBall();
  };
  load(0);

  const finish = () => {
    S.st = "done";
    onEnd({ won: false, score: S.score, level: S.wave + 1 });
  };

  function launch() {
    if (S.st !== "ready" && S.st !== "play") return;
    S.st = "play";
    S.balls.forEach((b) => {
      if (b.stuck) {
        b.stuck = false;
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.6, sp = baseSpeed(S.wave);
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; beep(600);
      }
    });
  }

  const boom = (x, y, col, n = 14) => {
    for (let i = 0; i < n; i++)
      S.parts.push({ x, y, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 7,
                     l: 30 + Math.random() * 20, col, s: 2 + Math.random() * 4 });
  };

  const setX = (cx) => {
    const r = canvas.getBoundingClientRect();
    S.px = Math.max(S.pads / 2, Math.min(W - S.pads / 2, ((cx - r.left) / r.width) * W));
  };

  function hit(b, br) {
    const cx = Math.max(br.x, Math.min(b.x, br.x + br.w));
    const cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
    const dx = b.x - cx, dy = b.y - cy;
    if (dx * dx + dy * dy > b.r * b.r) return false;
    if (Math.abs(dx) > Math.abs(dy)) { b.vx = Math.abs(b.vx) * (dx > 0 ? 1 : -1); b.x = cx + (dx > 0 ? 1 : -1) * b.r; }
    else { b.vy = Math.abs(b.vy) * (dy > 0 ? 1 : -1); b.y = cy + (dy > 0 ? 1 : -1) * b.r; }
    return true;
  }

  function drop(x, y) {
    if (Math.random() > 0.22) return;
    const T = [["F5", "multi", "#22c55e"], ["Ctrl+Z", "life", "#ec4899"], ["Zoom +", "wide", "#3b82f6"]];
    const t = T[Math.floor(Math.random() * T.length)];
    S.pw.push({ x, y: y + TOP, l: t[0], k: t[1], c: t[2] });
  }

  function update() {
    if (S.st !== "play") return;
    if (keys.ArrowLeft || keys.a) S.px -= 8;
    if (keys.ArrowRight || keys.d) S.px += 8;
    S.px = Math.max(S.pads / 2, Math.min(W - S.pads / 2, S.px));
    if (S.wide > 0 && --S.wide === 0) S.pads = 110;

    for (const br of S.bricks) if (br.vx) { br.x += br.vx; if (br.x < 10 || br.x + br.w > W - 10) br.vx *= -1; }

    for (const b of S.balls) {
      if (b.stuck) { b.x = S.px; b.y = paddle.y - b.r - 1; continue; }
      const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vy) / 5));
      for (let k = 0; k < n; k++) {
        b.x += b.vx / n; b.y += b.vy / n;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); beep(300, 0.03); }
        if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); beep(300, 0.03); }
        if (b.y < b.r + TOP) { b.y = b.r + TOP; b.vy = Math.abs(b.vy); beep(300, 0.03); }
        if (b.vy > 0 && b.y + b.r >= paddle.y && b.y < paddle.y + paddle.h &&
            b.x > S.px - S.pads / 2 - 4 && b.x < S.px + S.pads / 2 + 4) {
          const o = (b.x - S.px) / (S.pads / 2);
          const sp = Math.min(Math.max(Math.hypot(b.vx, b.vy) * 1.01, baseSpeed(S.wave)), maxSpeed(S.wave));
          const a = -Math.PI / 2 + o * 1.05;
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = paddle.y - b.r; beep(220, 0.05, "triangle");
        }
        for (const br of S.bricks) {
          if (br.hp <= 0) continue;
          const r = { x: br.x, y: br.y + TOP, w: br.w, h: br.h };
          if (hit(b, r)) {
            br.hp--; S.shake = 4;
            if (br.hp <= 0) {
              S.score += br.pts; boom(br.x + br.w / 2, br.y + TOP + br.h / 2, br.col, 18);
              drop(br.x + br.w / 2, br.y); beep(440 + Math.random() * 300, 0.08, "square", 0.05); S.shake = 7;
            } else beep(260, 0.04);
            break;
          }
        }
      }
      b.trail = b.trail || [];
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 10) b.trail.shift();
    }
    S.bricks = S.bricks.filter((b) => b.hp > 0);
    S.balls = S.balls.filter((b) => b.y < H + 20);

    if (!S.balls.length) {
      S.lives--; S.flash = 1; beep(110, 0.4, "sawtooth"); S.shake = 14;
      if (S.lives <= 0) return finish();
      resetBall();
    }

    for (const q of S.pw) {
      q.y += 2.6;
      if (q.y > paddle.y - 4 && q.y < paddle.y + paddle.h + 14 && Math.abs(q.x - S.px) < S.pads / 2 + 28) {
        q.dead = true; beep(800, 0.1, "sine", 0.06);
        if (q.k === "life") S.lives = Math.min(MAX_LIVES, S.lives + 1);
        if (q.k === "wide") { S.pads = 170; S.wide = 600; }
        if (q.k === "multi") {
          const src = S.balls.find((b) => !b.stuck);
          if (src) for (const d of [-0.5, 0.5]) {
            const a = Math.atan2(src.vy, src.vx) + d, s = Math.hypot(src.vx, src.vy);
            S.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 7, trail: [] });
          }
        }
      }
      if (q.y > H) q.dead = true;
    }
    S.pw = S.pw.filter((q) => !q.dead);
    for (const q of S.parts) { q.x += q.vx; q.y += q.vy; q.vy += 0.2; q.l--; }
    S.parts = S.parts.filter((q) => q.l > 0);
    if (S.shake > 0) S.shake *= 0.85;

    if (!S.bricks.length) {
      S.st = "next"; beep(900, 0.2);
      setTimeout(() => { if (!dead) { load(S.wave + 1); S.st = "ready"; } }, 1400);
    }
  }

  // ---------- dessin ----------
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
  const txt = (t, x, y, sz, col, al = "center", wt = 700) => {
    ctx.fillStyle = col; ctx.font = `${wt} ${sz}px ${FONT}`; ctx.textAlign = al; ctx.fillText(t, x, y);
  };
  const shade = (hex, amt) => {
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
    const f = (v) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
    return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`;
  };
  const heart = (cx, cy, s, col) => {
    ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.6, cy - s * 0.2, cx - s * 0.7, cy - s * 1.2, cx, cy - s * 0.4);
    ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.2, cx + s * 1.6, cy - s * 0.2, cx, cy + s * 0.9);
    ctx.fillStyle = col; ctx.fill();
  };

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0a0f24"); g.addColorStop(1, "#1a1140");
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.strokeStyle = "rgba(120,140,255,0.06)"; ctx.lineWidth = 1; ctx.beginPath();
    const off = (S.t * 0.3) % 40;
    for (let x = 0; x <= W; x += 40) { ctx.moveTo(x, TOP); ctx.lineTo(x, H); }
    for (let y = TOP + off; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    ctx.fillStyle = "rgba(200,210,255,0.5)";
    for (const s of stars) {
      s.y = (s.y + s.s) % H;
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(S.t * 0.02 + s.x));
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD(lv, spd) {
    ctx.fillStyle = "rgba(8,12,30,0.92)"; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(0, TOP - 1, W, 1);
    // score
    txt("SCORE", 20, 17, 10, "#8b93b8", "left", 600);
    txt(String(S.score), 20, 37, 20, "#ffffff", "left", 800);
    // URL + vague
    ctx.fillStyle = "rgba(255,255,255,0.07)"; rr(W / 2 - 160, 9, 320, 28, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1; ctx.stroke();
    txt("🔒 " + lv.name, W / 2 - 146, 28, 12, "#aab2d5", "left", 500);
    const bg = ctx.createLinearGradient(W / 2 + 62, 0, W / 2 + 152, 0);
    bg.addColorStop(0, "#38bdf8"); bg.addColorStop(1, "#a78bfa");
    ctx.fillStyle = bg; rr(W / 2 + 62, 13, 90, 20, 10); ctx.fill();
    txt("VAGUE " + (S.wave + 1), W / 2 + 107, 27, 10, "#0b1020", "center", 800);
    // vitesse
    const ratio = Math.max(0, Math.min(1, (spd - 5.2) / (15 - 5.2)));
    txt("⚡ ×" + (spd / 5.2).toFixed(1), W - 112, 28, 13, "#fbbf24", "right", 700);
    ctx.fillStyle = `hsl(${120 - 120 * ratio},90%,55%)`; ctx.fillRect(0, TOP - 2, W * ratio, 2);
    // cœurs
    for (let i = 0; i < MAX_LIVES; i++) {
      const cx = W - 80 + i * 28, cy = TOP / 2 - 1, on = i < S.lives;
      const pulse = on && S.lives === 1 ? 1 + 0.12 * Math.sin(S.t * 0.2) : 1;
      ctx.save();
      if (on) { ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 12; }
      heart(cx, cy, 8 * pulse, on ? "#ef4444" : "rgba(255,255,255,0.14)");
      ctx.restore();
    }
  }

  function drawBrick(b) {
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * (b.hp / b.max);
    ctx.shadowColor = b.col; ctx.shadowBlur = 10;
    const gr = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    gr.addColorStop(0, shade(b.col, 0.25)); gr.addColorStop(1, shade(b.col, -0.25));
    ctx.fillStyle = gr; rr(b.x, b.y, b.w, b.h, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.22)"; rr(b.x + 2, b.y + 2, b.w - 4, Math.min(5, b.h / 3), 3); ctx.fill();
    ctx.restore();
    if (b.h >= 16) {
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 3;
      txt(b.label, b.x + b.w / 2, b.y + b.h / 2 + 4, Math.min(12, b.h - 6), "#fff", "center", 600);
      ctx.restore();
    }
    if (b.max > 1 && b.h >= 20) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < Math.min(b.hp, 8); i++) { ctx.beginPath(); ctx.arc(b.x + 10 + i * 8, b.y + b.h - 7, 2.2, 0, 7); ctx.fill(); }
    }
  }

  function draw() {
    const lv = levels[S.wave % levels.length];
    const mv = S.balls.find((b) => !b.stuck);
    const spd = mv ? Math.hypot(mv.vx, mv.vy) : baseSpeed(S.wave);

    ctx.save(); ctx.clearRect(0, 0, W, H);
    if (S.shake > 0.5) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
    drawBackground();

    ctx.save(); ctx.translate(0, TOP);
    S.bricks.forEach(drawBrick);
    ctx.restore();

    for (const q of S.pw) {
      ctx.save(); ctx.shadowColor = q.c; ctx.shadowBlur = 14;
      const g = ctx.createLinearGradient(0, q.y - 11, 0, q.y + 11);
      g.addColorStop(0, shade(q.c, 0.3)); g.addColorStop(1, shade(q.c, -0.2));
      ctx.fillStyle = g; rr(q.x - 30, q.y - 11, 60, 22, 11); ctx.fill(); ctx.restore();
      txt(q.l, q.x, q.y + 4, 11, "#fff", "center", 800);
    }
    for (const q of S.parts) { ctx.globalAlpha = Math.min(1, q.l / 20); ctx.fillStyle = q.col; ctx.fillRect(q.x, q.y, q.s, q.s); }
    ctx.globalAlpha = 1;

    // raquette
    ctx.save(); ctx.shadowColor = "#7aa7ff"; ctx.shadowBlur = 18;
    const pg = ctx.createLinearGradient(S.px - S.pads / 2, 0, S.px + S.pads / 2, 0);
    pg.addColorStop(0, "#38bdf8"); pg.addColorStop(1, "#a78bfa");
    ctx.fillStyle = pg; rr(S.px - S.pads / 2, paddle.y, S.pads, paddle.h, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = "rgba(255,255,255,0.35)";
    rr(S.px - S.pads / 2 + 5, paddle.y + 2, S.pads - 10, 4, 2); ctx.fill();
    ctx.restore();

    // balles + traînée
    for (const b of S.balls) {
      (b.trail || []).forEach((p, i, a) => {
        ctx.globalAlpha = (i / a.length) * 0.35; ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.arc(p.x, p.y, b.r * (i / a.length), 0, 7); ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.save(); ctx.shadowColor = "#fde047"; ctx.shadowBlur = 16;
      const rg = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r);
      rg.addColorStop(0, "#fff"); rg.addColorStop(1, "#facc15");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); ctx.restore();
    }

    drawHUD(lv, spd);

    if (S.flash > 0.02) {
      const v = ctx.createRadialGradient(W / 2, H / 2, H / 3, W / 2, H / 2, H);
      v.addColorStop(0, "rgba(239,68,68,0)"); v.addColorStop(1, `rgba(239,68,68,${S.flash * 0.45})`);
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); S.flash *= 0.92;
    }

    if (S.st === "ready") {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(S.t * 0.08);
      ctx.fillStyle = "rgba(255,255,255,0.1)"; rr(W / 2 - 160, H / 2 + 104, 320, 40, 20); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.stroke();
      txt("Espace ou clic pour lancer", W / 2, H / 2 + 130, 16, "#e8ebff", "center", 600);
      ctx.globalAlpha = 1;
    }
    if (S.st === "next") {
      ctx.fillStyle = "rgba(5,8,22,0.8)"; ctx.fillRect(0, 0, W, H);
      txt("SITE DÉMOLI !", W / 2, H / 2 - 6, 40, "#fff", "center", 800);
      txt("Vague " + (S.wave + 2) + " · la balle accélère…", W / 2, H / 2 + 30, 17, "#aab2d5", "center", 500);
    }
    ctx.restore();
  }

  const onMove = (e) => setX(e.clientX);
  const onDown = (e) => { setX(e.clientX); launch(); };
  const onKeyDown = (e) => { keys[e.key] = true; if (e.key === " " || e.key === "Enter") { launch(); e.preventDefault(); } };
  const onKeyUp = (e) => { keys[e.key] = false; };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  const loop = () => { S.t++; update(); draw(); if (!dead) raf = requestAnimationFrame(loop); };
  loop();

  return {
    destroy() {
      dead = true; cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}