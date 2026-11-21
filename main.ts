// Palmera Heat - competition entry builder.
// This file is deliberately plain plumbing: it mirrors the playable
// game and its screenshots into the output directory exactly as they
// sit in the repository, then asks the vendored dossier builder to
// describe that mirror. Nothing is transformed, minified or renamed,
// so what the judges open is byte-for-byte what was authored here.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const rootDir = new URL(".", import.meta.url).pathname;
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });

let copiedFiles = 0;

function countTree(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) total += countTree(full);
    else if (entry.isFile() && statSync(full).isFile()) total += 1;
  }
  return total;
}

for (const folder of ["game", "screenshots"]) {
  const from = join(rootDir, folder);
  if (!existsSync(from)) continue;
  const into = join(outDir, folder);
  cpSync(from, into, { recursive: true });
  copiedFiles += countTree(into);
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outDir, "dossier.json"), dossier);

console.log(`Palmera Heat: copied ${copiedFiles} files into ${outDir}`);
console.log(`Palmera Heat: dossier written (${dossier.length} bytes) to ${join(outDir, "dossier.json")}`);
