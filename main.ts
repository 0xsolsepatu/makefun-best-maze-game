// Hands the entry in: copies game/ and screenshots/ to the output directory
// and writes dossier.json with the kit's buildDossier, byte for byte.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(output, { recursive: true });
cpSync(join(root, "game"), join(output, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(output, "screenshots"), { recursive: true });

const dossier = buildDossier(root, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(output, "dossier.json"), dossier);
console.log("wrote " + join(output, "dossier.json") + " (" + dossier.length + " bytes)");
