// EMBERFALL — the hand-in program for make.fun (Node 22, standard library
// only). The game itself is the static site in game/; this program copies
// game/ and screenshots/ into the output directory and writes dossier.json
// with the kit's vendored buildDossier, byte for byte as the gate expects.
// Run it locally the same way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for a game entry: dossier text budget, at most 4
// screenshots of 256 KiB, at most 993 files / 48 MiB under game/, and no
// path under game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('main.ts: dossier.json written for EMBERFALL');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: the dossier was refused: ${err.message}`);
  process.exitCode = 1;
}
