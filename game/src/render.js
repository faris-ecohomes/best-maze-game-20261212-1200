// Painting the drowned maze: sandstone corridors, mossy teal walls, fog
// over the unwalked dark, a golden trail where you have been, lantern glow,
// and flood water creeping up from the bottom rows. The minimap is the
// same maze on parchment, filling in tile by tile as you explore.

import { tileHash } from "./maze.js";

const key = (x, y) => `${x},${y}`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function mazeGeometry(width, height, cols, rows) {
  const tile = Math.min((width - 24) / cols, (height - 24) / rows);
  return {
    tile,
    ox: (width - tile * cols) / 2,
    oy: (height - tile * rows) / 2,
  };
}

function paintFloorTile(ctx, px, py, t, x, y, seed, dim) {
  const v = tileHash(x, y, seed);
  const warm = 226 + Math.floor(v * 26);
  const shade = dim ? 0.84 : 1;
  ctx.fillStyle = `rgb(${Math.floor(warm * shade)},${Math.floor((warm - 42) * shade)},${Math.floor((warm - 118) * shade)})`;
  ctx.fillRect(px, py, t + 0.5, t + 0.5);
  roundRect(ctx, px + 1.5, py + 1.5, t - 3, t - 3, Math.min(5, t * 0.15));
  ctx.fillStyle = dim ? "rgba(255,244,214,0.10)" : "rgba(255,248,224,0.20)";
  ctx.fill();
  ctx.strokeStyle = dim ? "rgba(96,74,42,0.45)" : "rgba(140,104,56,0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  if (v > 0.55) {
    ctx.strokeStyle = dim ? "rgba(60,50,36,0.45)" : "rgba(110,82,46,0.5)";
    ctx.beginPath();
    ctx.moveTo(px + t * (0.2 + v * 0.3), py + t * 0.25);
    ctx.lineTo(px + t * 0.5, py + t * 0.55);
    ctx.lineTo(px + t * (0.35 + v * 0.4), py + t * 0.82);
    ctx.stroke();
  }
  if (v < 0.16) {
    ctx.fillStyle = dim ? "rgba(90,140,90,0.35)" : "rgba(96,160,96,0.5)";
    ctx.beginPath();
    ctx.ellipse(px + t * 0.3, py + t * 0.72, t * 0.16, t * 0.09, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintWallTile(ctx, px, py, t, x, y, seed, dim) {
  const v = tileHash(x * 3 + 1, y * 5 + 2, seed);
  const lift = Math.max(3, t * 0.16);
  ctx.fillStyle = dim ? "#0d2436" : "#123044";
  ctx.fillRect(px, py, t + 0.5, t + 0.5);
  roundRect(ctx, px, py + lift, t, t - lift, 4);
  ctx.fill();
  const top = dim ? 40 + v * 14 : 52 + v * 20;
  ctx.fillStyle = `rgb(${Math.floor(top * 0.5)},${Math.floor(top * 1.3)},${Math.floor(top * 1.42)})`;
  roundRect(ctx, px + 1, py, t - 2, t - lift, 5);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  roundRect(ctx, px + 2, py + 2, t - 4, Math.max(3, t * 0.2), 4);
  ctx.fill();
  if (v > 0.45) {
    ctx.fillStyle = dim ? "rgba(70,140,84,0.5)" : "rgba(92,184,104,0.75)";
    for (let i = 0; i < 3; i++) {
      const mx = px + t * (0.2 + tileHash(x + i * 7, y, seed) * 0.6);
      const my = py + t * (0.18 + tileHash(x, y + i * 9, seed) * 0.5);
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(1.6, t * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (v > 0.86 && !dim) {
    ctx.fillStyle = "#ff9ec4";
    ctx.beginPath();
    ctx.arc(px + t * 0.72, py + t * 0.3, Math.max(2, t * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff0f6";
    ctx.beginPath();
    ctx.arc(px + t * 0.72, py + t * 0.3, Math.max(1, t * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintFogTile(ctx, px, py, t, x, y, seed, now) {
  const v = tileHash(x, y, seed + 99);
  ctx.fillStyle = v > 0.5 ? "#0c1d31" : "#0a1929";
  ctx.fillRect(px, py, t + 1, t + 1);
  if (v > 0.9) {
    const twinkle = 0.35 + 0.3 * Math.sin(now / 700 + v * 40);
    ctx.fillStyle = `rgba(190,225,255,${twinkle})`;
    ctx.beginPath();
    ctx.arc(px + t * (0.3 + v * 0.4), py + t * 0.4, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function glow(ctx, cx, cy, radius, color) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(255,170,40,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function paintLantern(ctx, cx, cy, t, lit, now) {
  const bob = Math.sin(now / 420 + cx) * t * 0.03;
  ctx.strokeStyle = "#3a2a16";
  ctx.lineWidth = Math.max(2, t * 0.09);
  ctx.beginPath();
  ctx.moveTo(cx, cy + t * 0.42);
  ctx.lineTo(cx, cy - t * 0.05);
  ctx.stroke();
  if (lit) glow(ctx, cx, cy - t * 0.18 + bob, t * 2.3, "rgba(255,190,70,0.55)");
  else glow(ctx, cx, cy - t * 0.18 + bob, t * 1.4, "rgba(255,190,70,0.38)");
  ctx.fillStyle = "#2c2110";
  roundRect(ctx, cx - t * 0.24, cy - t * 0.5 + bob, t * 0.48, t * 0.62, t * 0.12);
  ctx.fill();
  ctx.strokeStyle = lit ? "#57c98a" : "#ffb340";
  ctx.lineWidth = 2;
  ctx.stroke();
  const flame = ctx.createRadialGradient(cx, cy - t * 0.19 + bob, 0, cx, cy - t * 0.19 + bob, t * 0.26);
  flame.addColorStop(0, "#fff7d6");
  flame.addColorStop(0.55, "#ffc95e");
  flame.addColorStop(1, "#f07d12");
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(cx, cy - t * 0.19 + bob, t * 0.17, t * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!lit) {
    ctx.strokeStyle = `rgba(255,201,94,${0.65 + 0.35 * Math.sin(now / 260)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy - t * 0.05, t * (0.52 + 0.06 * Math.sin(now / 260)), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function paintFlask(ctx, cx, cy, t, now) {
  const bob = Math.sin(now / 380 + cy) * t * 0.04;
  glow(ctx, cx, cy + bob, t * 0.85, "rgba(110,220,255,0.30)");
  ctx.fillStyle = "#0e4a63";
  roundRect(ctx, cx - t * 0.16, cy - t * 0.28 + bob, t * 0.32, t * 0.58, t * 0.12);
  ctx.fill();
  ctx.fillStyle = "#46b6e8";
  roundRect(ctx, cx - t * 0.12, cy - t * 0.05 + bob, t * 0.24, t * 0.3, t * 0.08);
  ctx.fill();
  ctx.fillStyle = "#e8fbff";
  ctx.font = `bold ${Math.max(11, t * 0.42)}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("+8s", cx, cy - t * 0.52 + bob);
}

function paintExitGate(ctx, px, py, t, open, litCount, total, now) {
  const cx = px + t / 2;
  glow(ctx, cx, py + t * 0.45, t * (open ? 2.4 : 1.5), open ? "rgba(90,255,170,0.40)" : "rgba(255,120,90,0.26)");
  ctx.fillStyle = open ? "#1d5c3d" : "#4c2a20";
  ctx.beginPath();
  ctx.moveTo(px + t * 0.08, py + t);
  ctx.lineTo(px + t * 0.08, py + t * 0.42);
  ctx.arc(cx, py + t * 0.42, t * 0.42, Math.PI, 0);
  ctx.lineTo(px + t * 0.92, py + t);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = open ? "#b9ffd9" : "#241a2e";
  ctx.beginPath();
  ctx.moveTo(px + t * 0.24, py + t);
  ctx.lineTo(px + t * 0.24, py + t * 0.46);
  ctx.arc(cx, py + t * 0.46, t * 0.26, Math.PI, 0);
  ctx.lineTo(px + t * 0.76, py + t);
  ctx.closePath();
  ctx.fill();
  if (!open) {
    ctx.strokeStyle = "#c8cfd8";
    ctx.lineWidth = Math.max(2, t * 0.08);
    for (let i = 0; i < 3; i++) {
      const bx = px + t * (0.36 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(bx, py + t * 0.3);
      ctx.lineTo(bx, py + t * 0.98);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffb340";
    roundRect(ctx, cx - t * 0.17, py + t * 0.52, t * 0.34, t * 0.3, t * 0.07);
    ctx.fill();
    ctx.strokeStyle = "#ffb340";
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.beginPath();
    ctx.arc(cx, py + t * 0.52, t * 0.12, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#452a00";
    ctx.beginPath();
    ctx.arc(cx, py + t * 0.66, t * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  const label = open ? "EXIT OPEN" : `EXIT ${litCount}/${total}`;
  ctx.font = `bold ${Math.max(12, Math.min(19, t * 0.52))}px Verdana, sans-serif`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = open ? "rgba(10,70,40,0.92)" : "rgba(70,26,16,0.92)";
  roundRect(ctx, cx - w / 2, py - t * 0.62 + Math.sin(now / 500) * 2, w, 24, 12);
  ctx.fill();
  ctx.strokeStyle = open ? "#57c98a" : "#ff9a7a";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = open ? "#d2ffe6" : "#ffd9c9";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, py - t * 0.62 + 13 + Math.sin(now / 500) * 2);
}

function paintKeeper(ctx, cx, cy, t, face, moving, now) {
  const bob = moving ? Math.abs(Math.sin(now / 95)) * t * 0.07 : Math.sin(now / 600) * t * 0.02;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + t * 0.42, t * 0.3, t * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, cx + face * t * 0.34, cy - t * 0.05 - bob, t * 1.7, "rgba(255,190,70,0.40)");
  // Cloak
  const cloak = ctx.createLinearGradient(cx, cy - t * 0.55, cx, cy + t * 0.45);
  cloak.addColorStop(0, "#ff9a3d");
  cloak.addColorStop(1, "#c6530f");
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.58 - bob);
  ctx.quadraticCurveTo(cx + t * 0.36, cy - t * 0.1 - bob, cx + t * 0.3, cy + t * 0.42);
  ctx.quadraticCurveTo(cx, cy + t * 0.3, cx - t * 0.3, cy + t * 0.42);
  ctx.quadraticCurveTo(cx - t * 0.36, cy - t * 0.1 - bob, cx, cy - t * 0.58 - bob);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = "#ffe0bd";
  ctx.beginPath();
  ctx.arc(cx + face * t * 0.05, cy - t * 0.34 - bob, t * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a83f08";
  ctx.lineWidth = Math.max(2.5, t * 0.1);
  ctx.beginPath();
  ctx.arc(cx + face * t * 0.05, cy - t * 0.36 - bob, t * 0.22, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.fillStyle = "#33241a";
  ctx.beginPath();
  ctx.arc(cx + face * t * 0.12, cy - t * 0.34 - bob, Math.max(1.6, t * 0.04), 0, Math.PI * 2);
  ctx.fill();
  // Scarf
  ctx.fillStyle = "#1f7fb8";
  roundRect(ctx, cx - t * 0.2, cy - t * 0.16 - bob, t * 0.4, t * 0.13, t * 0.06);
  ctx.fill();
  // Hand lantern
  const lx = cx + face * t * 0.38;
  const ly = cy + t * 0.02 - bob + Math.sin(now / 300) * t * 0.03;
  ctx.strokeStyle = "#5a3a14";
  ctx.lineWidth = Math.max(2, t * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx + face * t * 0.18, cy - t * 0.05 - bob);
  ctx.lineTo(lx, ly - t * 0.16);
  ctx.stroke();
  ctx.fillStyle = "#2c2110";
  roundRect(ctx, lx - t * 0.13, ly - t * 0.16, t * 0.26, t * 0.34, t * 0.06);
  ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.ellipse(lx, ly + t * 0.01, t * 0.08, t * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function paintCompassMoth(ctx, cx, cy, angle, now) {
  const mx = cx + Math.cos(angle) * 34;
  const my = cy + Math.sin(angle) * 34 + Math.sin(now / 240) * 3;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(255,240,200,0.95)";
  const flap = 0.55 + 0.45 * Math.sin(now / 55);
  ctx.beginPath();
  ctx.ellipse(0, -6 * flap, 8, 4.5 * flap + 1.5, -0.5, 0, Math.PI * 2);
  ctx.ellipse(0, 6 * flap, 8, 4.5 * flap + 1.5, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8a5a16";
  ctx.beginPath();
  ctx.ellipse(1, 0, 6, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function paintMaze(ctx, width, height, state, now) {
  const { grid, cols, rows, seed } = state;
  const { tile: t, ox, oy } = mazeGeometry(width, height, cols, rows);
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#132c44");
  bg.addColorStop(1, "#0a1a2c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const litCount = state.lanterns.filter((l) => l.lit).length;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = ox + x * t;
      const py = oy + y * t;
      const seen = state.explored.has(key(x, y));
      const nearPlayer = Math.hypot(x - state.player.px, y - state.player.py) <= 2.7;
      const nearLit = state.lanterns.some((l) => l.lit && Math.hypot(x - l.x, y - l.y) <= 2.2);
      if (!seen && !nearPlayer) {
        paintFogTile(ctx, px, py, t, x, y, seed, now);
        continue;
      }
      const dim = !nearPlayer && !nearLit;
      if (grid[y][x] === 1) paintWallTile(ctx, px, py, t, x, y, seed, dim);
      else paintFloorTile(ctx, px, py, t, x, y, seed, dim);
    }
  }

  // Golden trail of everywhere the keeper has walked this run.
  if (state.trail.length > 1) {
    ctx.strokeStyle = "rgba(255,170,30,0.85)";
    ctx.lineWidth = Math.max(3.5, t * 0.2);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([1, Math.max(7, t * 0.42)]);
    ctx.beginPath();
    state.trail.forEach((p, i) => {
      const cx = ox + (p.x + 0.5) * t;
      const cy = oy + (p.y + 0.5) * t;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Click-to-walk route preview.
  if (state.route && state.route.length > 0) {
    ctx.fillStyle = "rgba(165,227,255,0.9)";
    for (const p of state.route) {
      ctx.beginPath();
      ctx.arc(ox + (p.x + 0.5) * t, oy + (p.y + 0.5) * t, Math.max(2.5, t * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const flask of state.flasks) {
    if (!flask.taken && state.explored.has(key(flask.x, flask.y))) {
      paintFlask(ctx, ox + (flask.x + 0.5) * t, oy + (flask.y + 0.5) * t, t, now);
    }
  }
  for (const lantern of state.lanterns) {
    if (state.explored.has(key(lantern.x, lantern.y)) || lantern.lit) {
      paintLantern(ctx, ox + (lantern.x + 0.5) * t, oy + (lantern.y + 0.5) * t, t, lantern.lit, now);
    }
  }
  if (state.explored.has(key(state.exit.x, state.exit.y)) || state.gateOpen) {
    paintExitGate(ctx, ox + state.exit.x * t, oy + state.exit.y * t, t, state.gateOpen, litCount, state.lanterns.length, now);
  } else {
    // Even in fog, a faint arch silhouette hints where the way out waits.
    const ex = ox + (state.exit.x + 0.5) * t;
    const ey = oy + (state.exit.y + 0.5) * t;
    ctx.strokeStyle = "rgba(255,154,122,0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ex, ey, t * 0.42, Math.PI, 0);
    ctx.moveTo(ex - t * 0.42, ey);
    ctx.lineTo(ex - t * 0.42, ey + t * 0.45);
    ctx.moveTo(ex + t * 0.42, ey);
    ctx.lineTo(ex + t * 0.42, ey + t * 0.45);
    ctx.stroke();
  }

  // Flood water over the drowned rows, with a wavy living edge.
  if (state.flood > 0.01) {
    const waterTop = oy + rows * t - state.flood * rows * t * 0.55;
    const grad = ctx.createLinearGradient(0, waterTop, 0, oy + rows * t);
    grad.addColorStop(0, "rgba(70,182,232,0.26)");
    grad.addColorStop(1, "rgba(16,90,150,0.50)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox, oy + rows * t);
    ctx.lineTo(ox, waterTop);
    for (let x = 0; x <= cols * t; x += 14) {
      ctx.lineTo(ox + x, waterTop + Math.sin(now / 380 + x / 46) * 4.5);
    }
    ctx.lineTo(ox + cols * t, oy + rows * t);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(200,240,255,0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= cols * t; x += 14) {
      const wy = waterTop + Math.sin(now / 380 + x / 46) * 4.5;
      if (x === 0) ctx.moveTo(ox + x, wy);
      else ctx.lineTo(ox + x, wy);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(220,245,255,0.8)";
    ctx.font = "bold 15px Verdana, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("FLOOD", ox + 10, waterTop - 10);
  }

  // Spark particles from pickups and the gate.
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(ox + p.x * t, oy + p.y * t, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const pcx = ox + (state.player.px + 0.5) * t;
  const pcy = oy + (state.player.py + 0.5) * t;
  paintKeeper(ctx, pcx, pcy, t * 1.22, state.player.face, state.player.moving, now);
  if (state.compassAngle !== null && state.phase === "playing") {
    paintCompassMoth(ctx, pcx, pcy - t * 0.3, state.compassAngle, now);
  }

  // Soft vignette so the lit maze feels like dusk, not a spreadsheet.
  const vig = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 0.95);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(2,8,18,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

export function paintMinimap(ctx, width, height, state) {
  const { grid, cols, rows } = state;
  ctx.fillStyle = "#0d1f33";
  ctx.fillRect(0, 0, width, height);
  const labelH = 26;
  const t = Math.min((width - 16) / cols, (height - labelH - 12) / rows);
  const ox = (width - t * cols) / 2;
  const oy = 8 + (height - labelH - 12 - t * rows) / 2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = ox + x * t;
      const py = oy + y * t;
      if (!state.explored.has(key(x, y))) {
        ctx.fillStyle = "#13273d";
        ctx.fillRect(px, py, t + 0.5, t + 0.5);
      } else if (grid[y][x] === 1) {
        ctx.fillStyle = "#2c5a72";
        ctx.fillRect(px, py, t + 0.5, t + 0.5);
      } else {
        ctx.fillStyle = "#e8cf9e";
        ctx.fillRect(px, py, t + 0.5, t + 0.5);
      }
    }
  }
  // Flood shading on the map too, so the drowned rows read at a glance.
  if (state.flood > 0.01) {
    const waterTop = oy + rows * t - state.flood * rows * t * 0.55;
    ctx.fillStyle = "rgba(46,150,220,0.42)";
    ctx.fillRect(ox, waterTop, cols * t, oy + rows * t - waterTop);
  }
  const dot = (x, y, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * t, oy + (y + 0.5) * t, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const flask of state.flasks) {
    if (!flask.taken && state.explored.has(key(flask.x, flask.y))) dot(flask.x, flask.y, "#46b6e8", Math.max(3, t * 0.3));
  }
  for (const lantern of state.lanterns) {
    if (lantern.lit) dot(lantern.x, lantern.y, "#57c98a", Math.max(3.5, t * 0.34));
    else if (state.explored.has(key(lantern.x, lantern.y))) dot(lantern.x, lantern.y, "#ffb340", Math.max(4, t * 0.4));
    else {
      ctx.strokeStyle = "rgba(255,179,64,0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox + (lantern.x + 0.5) * t, oy + (lantern.y + 0.5) * t, Math.max(4, t * 0.42), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Exit arch marker, always on the map: the way out is worth finding.
  const ex = ox + (state.exit.x + 0.5) * t;
  const ey = oy + (state.exit.y + 0.5) * t;
  ctx.strokeStyle = state.gateOpen ? "#57c98a" : "#ff8a7a";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(5, t * 0.5), Math.PI, 0);
  ctx.moveTo(ex - Math.max(5, t * 0.5), ey);
  ctx.lineTo(ex - Math.max(5, t * 0.5), ey + Math.max(5, t * 0.5));
  ctx.moveTo(ex + Math.max(5, t * 0.5), ey);
  ctx.lineTo(ex + Math.max(5, t * 0.5), ey + Math.max(5, t * 0.5));
  ctx.stroke();
  // Keeper: white ring with an orange heart.
  dot(state.player.x, state.player.y, "#ffffff", Math.max(4.5, t * 0.46));
  dot(state.player.x, state.player.y, "#f07d12", Math.max(3, t * 0.3));

  ctx.fillStyle = "#ffd98a";
  ctx.font = "bold 15px Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const pct = Math.round((state.exploredCorridors / state.totalCorridors) * 100);
  ctx.fillText(`MAP ${pct}% FILLED · LANTERNS ${state.lanterns.filter((l) => l.lit).length}/${state.lanterns.length}`, width / 2, height - labelH / 2 - 2);
}
