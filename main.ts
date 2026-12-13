// Lanterns Before the Flood — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, $MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with the kit's vendored buildDossier. Running it twice
// writes the same bytes: it only copies checked-in files, nothing generated.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The output directory itself is a mount point in the grader, so it must
// never be removed; only stale contents from an earlier run are cleared.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
mkdirSync(join(outputDir, "screenshots"), { recursive: true });
if (existsSync(join(repoRoot, "screenshots"))) {
  cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, caps));
console.log("Lanterns Before the Flood: game/, screenshots/ and dossier.json written.");
