// Palmera Heat - competition entry plumbing.
// Copies the playable game and its screenshots into the output folder
// byte-for-byte, then asks the bundled dossier builder to describe the
// result. All game logic lives under game/; this file only moves bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const rootDir = new URL(".", import.meta.url).pathname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });

let copiedFiles = 0;
function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

for (const name of ["game", "screenshots"]) {
  const from = join(rootDir, name);
  if (!existsSync(from)) continue;
  cpSync(from, join(outDir, name), { recursive: true });
  copiedFiles += countFiles(from);
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outDir, "dossier.json"), dossier);
console.log("copied files:", copiedFiles);
console.log("dossier bytes:", dossier.length);
console.log("output dir:", outDir);
