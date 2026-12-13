// Lanterns Before the Flood — game state and rules.
// The chain every run follows: light every sun-lantern (each one reveals
// map and pays score) -> the exit gate unlocks -> reach it before the
// flood timer runs out. Wrong turns cost the only currency: water-time.

import { LEVELS, SCORE, levelLabel } from "./levels.js";
import { generateMaze, placeRun, findPath, isOpen, seededRandom } from "./maze.js";
import { paintMaze, paintMinimap, mazeGeometry } from "./render.js";
import { SoundKit } from "./audio.js";

const $ = (id) => document.getElementById(id);
const mazeCanvas = $("maze");
const mapCanvas = $("minimap");
const sound = new SoundKit();

const KEY_DIRS = {
  arrowup: { dx: 0, dy: -1 }, w: { dx: 0, dy: -1 },
  arrowdown: { dx: 0, dy: 1 }, s: { dx: 0, dy: 1 },
  arrowleft: { dx: -1, dy: 0 }, a: { dx: -1, dy: 0 },
  arrowright: { dx: 1, dy: 0 }, d: { dx: 1, dy: 0 },
};

class FloodGame {
  constructor() {
    this.levelIndex = 0;
    this.cleared = new Set();
    this.runSeedBump = 0;
    this.keys = new Set();
    this.lastHudSecond = -1;
    this.startLevel(0, LEVELS[0].seed);
  }

  startLevel(index, seed) {
    this.levelIndex = index;
    const cfg = LEVELS[index];
    this.cfg = cfg;
    this.seed = seed;
    this.grid = generateMaze(cfg.cols, cfg.rows, cfg.loops, seed);
    const placed = placeRun(this.grid, cfg.lanterns, seed);
    this.start = placed.start;
    this.exit = placed.exit;
    this.lanterns = placed.lanterns;
    this.flasks = placed.flasks;
    this.cols = cfg.cols;
    this.rows = cfg.rows;
    this.player = {
      x: this.start.x, y: this.start.y,
      px: this.start.x, py: this.start.y,
      face: 1, moving: false,
    };
    this.stepFrom = null;
    this.stepTo = null;
    this.stepProgress = 0;
    this.route = [];
    this.explored = new Set();
    this.trail = [{ ...this.start }];
    this.totalCorridors = this.grid.flat().filter((c) => c === 0).length;
    this.exploredCorridors = 0;
    this.steps = 0;
    this.score = 0;
    this.timeLeft = cfg.seconds;
    this.elapsed = 0;
    this.flood = 0;
    this.gateOpen = false;
    this.phase = "playing"; // playing | won | drowned
    this.particles = [];
    this.compassAngle = null;
    this.toastUntil = 0;
    this.revealAround(this.start.x, this.start.y, 3.1);
    this.hideBanner();
    this.syncLevelDots();
    this.updateHud(true);
    this.setObjective(`Light ${cfg.lanterns} sun-lanterns to unlock the exit gate. Follow the moth.`);
  }

  restart() {
    this.runSeedBump += 1;
    this.startLevel(this.levelIndex, this.cfg.seed + this.runSeedBump * 1013);
    this.showToast("A new maze, the same rising water.");
  }

  revealAround(cx, cy, radius) {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
        if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) continue;
        if (Math.hypot(x - cx, y - cy) > radius) continue;
        const k = `${x},${y}`;
        if (!this.explored.has(k)) {
          this.explored.add(k);
          if (this.grid[y][x] === 0) this.exploredCorridors++;
        }
      }
    }
  }

  litCount() {
    return this.lanterns.filter((l) => l.lit).length;
  }

  mapPercent() {
    return Math.round((this.exploredCorridors / this.totalCorridors) * 100);
  }

  isFlooded(x, y) {
    // Water climbs the bottom 55% of rows over a run; the timer, not the
    // waterline, is what finally takes the maze.
    return y > this.rows - 1 - this.flood * this.rows * 0.55;
  }

  burst(x, y, color, count = 22) {
    const rand = seededRandom((x * 131 + y * 17 + this.steps) >>> 0);
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const speed = 0.6 + rand() * 1.8;
      this.particles.push({
        x: x + 0.5, y: y + 0.5,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
        life: 1, size: 2 + rand() * 3, color,
      });
    }
  }

  showToast(text) {
    const toast = $("toast");
    toast.textContent = text;
    toast.hidden = false;
    this.toastUntil = performance.now() + 2600;
  }

  setObjective(text) {
    $("objective").textContent = text;
  }

  hideBanner() {
    $("banner").hidden = true;
  }

  showBanner(title, body, buttonText, onClick) {
    $("banner-title").textContent = title;
    $("banner-body").textContent = body;
    const button = $("banner-button");
    button.textContent = buttonText;
    button.onclick = () => {
      sound.wake();
      onClick();
    };
    $("banner").hidden = false;
  }

  // ---- movement -------------------------------------------------------

  tryStep(dx, dy) {
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (dx !== 0) this.player.face = dx;
    if (!isOpen(this.grid, nx, ny)) {
      sound.bump();
      return false;
    }
    this.stepFrom = { x: this.player.x, y: this.player.y };
    this.stepTo = { x: nx, y: ny };
    this.stepProgress = 0;
    this.player.moving = true;
    return true;
  }

  arriveAt(x, y) {
    this.player.x = x;
    this.player.y = y;
    this.steps++;
    this.score = Math.max(0, this.score - SCORE.stepCost);
    this.trail.push({ x, y });
    if (this.trail.length > 900) this.trail.splice(0, 200);
    this.revealAround(x, y, 3.1);
    sound.step(this.isFlooded(x, y));

    const lantern = this.lanterns.find((l) => !l.lit && l.x === x && l.y === y);
    if (lantern) this.lightLantern(lantern);

    const flask = this.flasks.find((f) => !f.taken && f.x === x && f.y === y);
    if (flask) {
      flask.taken = true;
      this.timeLeft += SCORE.oilSeconds;
      this.score += SCORE.oilFlask;
      this.burst(x, y, "#7ad9ff", 16);
      sound.flask();
      this.showToast(`Oil flask: +${SCORE.oilSeconds} seconds of lamplight.`);
    }

    if (x === this.exit.x && y === this.exit.y) {
      if (this.gateOpen) this.winLevel();
      else {
        sound.lockedRattle();
        this.showToast(`The gate is chained shut — ${this.litCount()}/${this.lanterns.length} lanterns lit.`);
      }
    }
    this.updateHud();
  }

  lightLantern(lantern) {
    lantern.lit = true;
    this.score += SCORE.lantern;
    this.revealAround(lantern.x, lantern.y, 3.9);
    this.burst(lantern.x, lantern.y, "#ffc95e", 30);
    sound.lanternLit(this.litCount());
    if (this.litCount() === this.lanterns.length) {
      this.gateOpen = true;
      this.revealAround(this.exit.x, this.exit.y, 2.7);
      this.burst(this.exit.x, this.exit.y, "#7dffb0", 36);
      sound.gateOpen();
      this.showToast("Every lantern lit — the exit gate swings open!");
      this.setObjective("The gate is open. Run for the green EXIT arch before the flood peaks!");
    } else {
      const left = this.lanterns.length - this.litCount();
      this.showToast(`Lantern lit ${this.litCount()}/${this.lanterns.length} — ${left} to go.`);
      this.setObjective(`${left} lantern${left > 1 ? "s" : ""} still dark. The moth knows the way.`);
    }
  }

  winLevel() {
    this.phase = "won";
    this.cleared.add(this.levelIndex);
    const timeBonus = Math.round(this.timeLeft) * SCORE.secondLeft;
    const mapBonus = this.mapPercent() * SCORE.mapPercent;
    this.score += timeBonus + mapBonus;
    this.burst(this.exit.x, this.exit.y, "#7dffb0", 44);
    sound.win();
    this.syncLevelDots();
    this.updateHud(true);
    const last = this.levelIndex === LEVELS.length - 1;
    const body =
      `You escaped ${this.cfg.name} with ${formatTime(this.timeLeft)} to spare.\n` +
      `Steps ${this.steps} · Map ${this.mapPercent()}% filled · Lanterns ${this.litCount()}/${this.lanterns.length}\n` +
      `Time bonus +${timeBonus} · Map bonus +${mapBonus} · Score ${this.score.toLocaleString("en-US")}`;
    if (last) {
      this.showBanner("The Sunken Gate is yours!", `${body}\nEvery maze drained, every lantern lit. Play again for a faster run.`,
        "Play from Level 1", () => this.startLevel(0, LEVELS[0].seed + ++this.runSeedBump * 1013));
    } else {
      this.showBanner("Out before the flood!", body, `Next: ${levelLabel(this.levelIndex + 1)}`,
        () => this.startLevel(this.levelIndex + 1, LEVELS[this.levelIndex + 1].seed + this.runSeedBump * 1013));
    }
  }

  drown() {
    this.phase = "drowned";
    sound.drowned();
    this.updateHud(true);
    this.showBanner(
      "The water took the maze",
      `You lit ${this.litCount()}/${this.lanterns.length} lanterns and filled ${this.mapPercent()}% of the map in ${this.steps} steps.\n` +
      `Score ${this.score.toLocaleString("en-US")}. Oil flasks buy seconds; dead ends cost them.`,
      "Try this maze again",
      () => this.restart(),
    );
  }

  // ---- per-frame update ------------------------------------------------

  update(dt, now) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 2.4 * dt;
      p.life -= dt * 1.1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.toastUntil && now > this.toastUntil) {
      $("toast").hidden = true;
      this.toastUntil = 0;
    }
    if (this.phase !== "playing") {
      this.player.moving = false;
      return;
    }

    this.elapsed += dt;
    this.timeLeft -= dt;
    this.flood = Math.min(1, Math.max(0, 1 - this.timeLeft / this.cfg.seconds));
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.flood = 1;
      this.drown();
      return;
    }

    if (!this.stepTo) {
      let moved = false;
      for (const name of this.keys) {
        const dir = KEY_DIRS[name];
        if (dir) {
          this.route = [];
          moved = this.tryStep(dir.dx, dir.dy);
          if (moved) break;
          this.keys.delete(name);
        }
      }
      if (!moved && this.route.length > 0) {
        const next = this.route[0];
        if (this.tryStep(next.x - this.player.x, next.y - this.player.y)) this.route.shift();
        else this.route = [];
      }
    }

    if (this.stepTo) {
      const inWater = this.isFlooded(this.stepTo.x, this.stepTo.y);
      const speed = inWater ? 3.1 : 6.2; // tiles per second; floodwater drags
      this.stepProgress += dt * speed;
      const k = Math.min(1, this.stepProgress);
      this.player.px = this.stepFrom.x + (this.stepTo.x - this.stepFrom.x) * k;
      this.player.py = this.stepFrom.y + (this.stepTo.y - this.stepFrom.y) * k;
      if (k >= 1) {
        const { x, y } = this.stepTo;
        this.stepTo = null;
        this.stepFrom = null;
        this.player.moving = false;
        this.arriveAt(x, y);
      }
    } else {
      this.player.px = this.player.x;
      this.player.py = this.player.y;
      this.player.moving = false;
    }

    // The moth-compass points at the nearest dark lantern, then the exit.
    const target = this.gateOpen
      ? this.exit
      : this.lanterns.filter((l) => !l.lit)
          .sort((a, b) => dist2(a, this.player) - dist2(b, this.player))[0];
    this.compassAngle = target
      ? Math.atan2(target.y - this.player.py, target.x - this.player.px)
      : null;

    if (Math.floor(this.timeLeft) !== this.lastHudSecond) this.updateHud();
  }

  // ---- HUD --------------------------------------------------------------

  syncLevelDots() {
    const wrap = $("level-dots");
    wrap.innerHTML = "";
    LEVELS.forEach((cfg, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(i + 1);
      button.title = levelLabel(i);
      if (i === this.levelIndex) button.className = "current";
      else if (this.cleared.has(i)) button.className = "cleared";
      button.onclick = () => {
        sound.wake();
        this.startLevel(i, cfg.seed + this.runSeedBump * 1013);
      };
      wrap.appendChild(button);
    });
    $("level-name").textContent = levelLabel(this.levelIndex);
  }

  updateHud(force = false) {
    this.lastHudSecond = Math.floor(this.timeLeft);
    const lit = this.litCount();
    const total = this.lanterns.length;
    $("stat-time").textContent = formatTime(this.timeLeft);
    $("stat-time").className = `stat-value${this.timeLeft < 15 && this.phase === "playing" ? " danger" : ""}`;
    $("stat-steps").textContent = String(this.steps);
    $("stat-score").textContent = this.score.toLocaleString("en-US");
    $("stat-map").textContent = `${this.mapPercent()}%`;
    const floodPct = Math.round(this.flood * 100);
    $("flood-fill").style.width = `${floodPct}%`;
    $("flood-pct").textContent = `${floodPct}%`;

    $("chain-lanterns-text").textContent = `LANTERNS ${lit}/${total}`;
    $("chain-gate-text").textContent = this.gateOpen ? "GATE OPEN" : "GATE LOCKED";
    $("chain-exit-text").textContent = this.phase === "won" ? "ESCAPED!" : "EXIT BEFORE FLOOD";
    $("chain-lanterns").className = `chain-step${lit === total ? " done" : " active"}`;
    $("chain-gate").className = `chain-step${this.gateOpen ? " done" : lit === total ? " active" : ""}`;
    $("chain-exit").className = `chain-step${this.phase === "won" ? " done" : this.gateOpen ? " active" : ""}`;
    if (force) this.syncLevelDots();
  }

  draw(now) {
    paintMaze(mazeCanvas.getContext("2d"), mazeCanvas.width, mazeCanvas.height, this, now);
    paintMinimap(mapCanvas.getContext("2d"), mapCanvas.width, mapCanvas.height, this);
  }
}

function dist2(a, b) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ---- input wiring --------------------------------------------------------

const game = new FloodGame();
window.floodGame = game;

window.addEventListener("keydown", (event) => {
  const name = event.key.toLowerCase();
  if (KEY_DIRS[name]) {
    event.preventDefault();
    sound.wake();
    game.keys.add(name);
  } else if (name === "r") {
    sound.wake();
    game.restart();
  } else if (name === "m") {
    toggleSound();
  } else if (name === "enter" && game.phase !== "playing") {
    $("banner-button").click();
  }
});
window.addEventListener("keyup", (event) => game.keys.delete(event.key.toLowerCase()));

mazeCanvas.addEventListener("click", (event) => {
  sound.wake();
  if (game.phase !== "playing") return;
  const rect = mazeCanvas.getBoundingClientRect();
  const mx = ((event.clientX - rect.left) / rect.width) * mazeCanvas.width;
  const my = ((event.clientY - rect.top) / rect.height) * mazeCanvas.height;
  const { tile, ox, oy } = mazeGeometry(mazeCanvas.width, mazeCanvas.height, game.cols, game.rows);
  const tx = Math.floor((mx - ox) / tile);
  const ty = Math.floor((my - oy) / tile);
  if (!isOpen(game.grid, tx, ty)) return;
  const path = findPath(game.grid, { x: game.player.x, y: game.player.y }, { x: tx, y: ty });
  if (path && path.length > 0) {
    game.route = path;
    game.showToast(`Path-walking ${path.length} steps — any key takes back control.`);
  }
});

function toggleSound() {
  sound.enabled = !sound.enabled;
  $("btn-sound").textContent = `Sound: ${sound.enabled ? "on" : "off"} (M)`;
}
$("btn-restart").onclick = () => { sound.wake(); game.restart(); };
$("btn-sound").onclick = () => { sound.wake(); toggleSound(); };

// ---- screenshot staging ---------------------------------------------------
// ?shot=cover|deep|gate|win walks a real run along real corridor paths so
// the maker's screenshots show genuine mid-game states of this same code.

function walkPathTo(target) {
  const path = findPath(game.grid, { x: game.player.x, y: game.player.y }, target);
  if (!path) return;
  for (const step of path) {
    game.player.x = step.x;
    game.player.y = step.y;
    game.steps++;
    game.trail.push({ x: step.x, y: step.y });
    game.revealAround(step.x, step.y, 3.1);
    const lantern = game.lanterns.find((l) => !l.lit && l.x === step.x && l.y === step.y);
    if (lantern) game.lightLantern(lantern);
    const flask = game.flasks.find((f) => !f.taken && f.x === step.x && f.y === step.y);
    if (flask) {
      flask.taken = true;
      game.timeLeft += SCORE.oilSeconds;
      game.score += SCORE.oilFlask;
    }
  }
  game.player.px = game.player.x;
  game.player.py = game.player.y;
  game.player.face = 1;
}

function stageShot(name) {
  if (name === "cover") {
    game.startLevel(2, LEVELS[2].seed);
    const order = [...game.lanterns].sort((a, b) =>
      findPath(game.grid, game.start, a).length - findPath(game.grid, game.start, b).length);
    walkPathTo(order[0]);
    walkPathTo(order[1]);
    const towardThird = findPath(game.grid, { x: game.player.x, y: game.player.y }, order[2]);
    const partial = towardThird[Math.floor(towardThird.length * 0.78)];
    walkPathTo(partial);
    game.timeLeft = 52;
    game.flood = 1 - 52 / game.cfg.seconds;
    game.score = 1240;
    game.setObjective("One lantern still dark — the moth points onward, the flood is at your heels.");
  } else if (name === "deep") {
    game.startLevel(4, LEVELS[4].seed);
    const nearest = [...game.lanterns].sort((a, b) =>
      findPath(game.grid, game.start, a).length - findPath(game.grid, game.start, b).length)[0];
    walkPathTo(nearest);
    const onward = game.lanterns.find((l) => !l.lit);
    const path = findPath(game.grid, { x: game.player.x, y: game.player.y }, onward);
    walkPathTo(path[Math.floor(path.length * 0.4)]);
    game.timeLeft = 118;
    game.flood = 1 - 118 / game.cfg.seconds;
    game.score = 860;
    game.setObjective("The Sunken Gate: four lanterns, three shortcuts, one very patient flood.");
  } else if (name === "gate") {
    game.startLevel(1, LEVELS[1].seed);
    for (const lantern of [...game.lanterns]) walkPathTo(lantern);
    const toExit = findPath(game.grid, { x: game.player.x, y: game.player.y }, game.exit);
    walkPathTo(toExit[Math.max(0, toExit.length - 4)]);
    game.timeLeft = 23;
    game.flood = 1 - 23 / game.cfg.seconds;
    game.score = 1985;
    game.setObjective("The gate is open. Run for the green EXIT arch before the flood peaks!");
  } else if (name === "win") {
    game.startLevel(2, LEVELS[2].seed);
    for (const lantern of [...game.lanterns]) walkPathTo(lantern);
    game.timeLeft = 38;
    game.flood = 1 - 38 / game.cfg.seconds;
    game.score = 1610;
    walkPathTo(game.exit);
    game.winLevel();
  } else {
    return;
  }
  const mothTarget = game.gateOpen
    ? game.exit
    : game.lanterns.filter((l) => !l.lit)
        .sort((a, b) => dist2(a, game.player) - dist2(b, game.player))[0];
  game.compassAngle = mothTarget
    ? Math.atan2(mothTarget.y - game.player.py, mothTarget.x - game.player.px)
    : null;
  game.particles = []; // let pickup sparks settle before the shutter
  game.updateHud(true);
  $("toast").hidden = true;
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);

// ---- main loop -------------------------------------------------------------

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!shot) game.update(dt, now);
  else {
    // Staged screenshots still breathe: particles settle, water shimmers.
    for (const p of game.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.4;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
    game.compassAngle = game.phase === "playing" ? game.compassAngle ?? -0.6 : null;
  }
  game.draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
