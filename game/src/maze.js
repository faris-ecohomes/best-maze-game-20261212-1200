// Maze carving and route-finding. A maze is a grid of tiles: 1 is a wall,
// 0 is a corridor. The keeper walks corridors; lanterns and the exit gate
// sit on corridor tiles chosen for how far the walk to them really is.

export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tileHash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

// Recursive-backtracker carve on the odd lattice, then knock a few extra
// walls down so a wrong turn can still loop back instead of dead-ending.
export function generateMaze(cols, rows, loops, seed) {
  const rand = seededRandom(seed);
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cell.x + d.dx * 2, y: cell.y + d.dy * 2, wx: cell.x + d.dx, wy: cell.y + d.dy }))
      .filter((n) => n.x > 0 && n.y > 0 && n.x < cols - 1 && n.y < rows - 1 && grid[n.y][n.x] === 1);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(rand() * options.length)];
    grid[next.wy][next.wx] = 0;
    grid[next.y][next.x] = 0;
    stack.push({ x: next.x, y: next.y });
  }
  let knocked = 0;
  let guard = 0;
  while (knocked < loops && guard++ < 400) {
    const x = 1 + Math.floor(rand() * (cols - 2));
    const y = 1 + Math.floor(rand() * (rows - 2));
    if (grid[y][x] !== 1) continue;
    const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
    const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
    if (horizontal !== vertical) {
      grid[y][x] = 0;
      knocked++;
    }
  }
  return grid;
}

export function isOpen(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === 0;
}

// Breadth-first distances from one tile over every corridor.
export function distanceField(grid, start) {
  const dist = grid.map((row) => row.map(() => -1));
  const queue = [start];
  dist[start.y][start.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (isOpen(grid, nx, ny) && dist[ny][nx] === -1) {
        dist[ny][nx] = dist[cur.y][cur.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

// Shortest corridor path from `from` to `to`, as a list of tiles after `from`.
export function findPath(grid, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map();
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const key = `${nx},${ny}`;
      if (!isOpen(grid, nx, ny) || seen.has(key)) continue;
      seen.add(key);
      prev.set(key, cur);
      if (nx === to.x && ny === to.y) {
        const path = [{ x: nx, y: ny }];
        let step = cur;
        while (!(step.x === from.x && step.y === from.y)) {
          path.unshift(step);
          step = prev.get(`${step.x},${step.y}`);
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function deadEnds(grid) {
  const ends = [];
  for (let y = 1; y < grid.length - 1; y++) {
    for (let x = 1; x < grid[0].length - 1; x++) {
      if (grid[y][x] !== 0) continue;
      const open = DIRS.filter((d) => isOpen(grid, x + d.dx, y + d.dy)).length;
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// Lay out one run: start bottom-left, exit at the farthest walk, lanterns
// spread over far dead ends (so each one is a detour that costs flood-time),
// oil flasks on mid-distance side corridors.
export function placeRun(grid, lanternCount, seed) {
  const rand = seededRandom(seed * 31 + 7);
  const start = { x: 1, y: grid.length - 2 };
  const fromStart = distanceField(grid, start);
  let exit = start;
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      if (fromStart[y][x] > fromStart[exit.y][exit.x]) exit = { x, y };
    }
  }
  const ends = deadEnds(grid)
    .filter((p) => !(p.x === start.x && p.y === start.y) && !(p.x === exit.x && p.y === exit.y))
    .sort((a, b) => fromStart[b.y][b.x] - fromStart[a.y][a.x]);
  const lanterns = [];
  for (const candidate of ends) {
    if (lanterns.length >= lanternCount) break;
    const spaced = lanterns.every((l) => Math.abs(l.x - candidate.x) + Math.abs(l.y - candidate.y) >= 7);
    if (spaced && fromStart[candidate.y][candidate.x] >= 8) lanterns.push({ ...candidate, lit: false });
  }
  // Top up from any far corridor if dead ends ran short.
  let guard = 0;
  while (lanterns.length < lanternCount && guard++ < 600) {
    const x = 1 + Math.floor(rand() * (grid[0].length - 2));
    const y = 1 + Math.floor(rand() * (grid.length - 2));
    if (grid[y][x] !== 0 || fromStart[y][x] < 10) continue;
    if ((x === exit.x && y === exit.y) || lanterns.some((l) => l.x === x && l.y === y)) continue;
    lanterns.push({ x, y, lit: false });
  }
  const flasks = [];
  guard = 0;
  while (flasks.length < 2 && guard++ < 600) {
    const x = 1 + Math.floor(rand() * (grid[0].length - 2));
    const y = 1 + Math.floor(rand() * (grid.length - 2));
    if (grid[y][x] !== 0 || fromStart[y][x] < 6) continue;
    if ((x === exit.x && y === exit.y) || lanterns.some((l) => l.x === x && l.y === y)) continue;
    if (flasks.some((f) => f.x === x && f.y === y)) continue;
    flasks.push({ x, y, taken: false });
  }
  return { start, exit, lanterns, flasks };
}
