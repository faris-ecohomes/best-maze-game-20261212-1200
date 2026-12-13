// The five drowned mazes. Each one is bigger, darker and faster-flooding
// than the last, and asks for more lanterns before its gate will open.

export const LEVELS = [
  { name: "Canal Steps",    cols: 17, rows: 13, lanterns: 2, seconds: 80,  loops: 7, seed: 1201 },
  { name: "Moss Arcade",    cols: 21, rows: 15, lanterns: 3, seconds: 105, loops: 6, seed: 3417 },
  { name: "Drowned Market", cols: 25, rows: 17, lanterns: 3, seconds: 125, loops: 5, seed: 9021 },
  { name: "Bell Cistern",   cols: 27, rows: 19, lanterns: 4, seconds: 150, loops: 4, seed: 5551 },
  { name: "The Sunken Gate", cols: 31, rows: 21, lanterns: 4, seconds: 175, loops: 3, seed: 7777 },
];

export const SCORE = {
  lantern: 250,
  oilFlask: 60,
  oilSeconds: 8,
  mapPercent: 4,
  secondLeft: 12,
  stepCost: 1,
};

export function levelLabel(index) {
  return `Level ${index + 1} · ${LEVELS[index].name}`;
}
