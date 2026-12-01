// EMBERFALL — the hand-in program for best-survival-game-20261130-2200.
//
// It stages the finished game into the output directory and writes the
// dossier the judges read: game/ and screenshots/ copied verbatim, then
// dossier.json built from what landed there, so the dossier always matches
// the files actually handed in.

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// Where the entry lives on disk: the repository root, beside this file.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// Where the hand-in goes: the platform's /output, or MAKEFUN_OUTPUT_DIR
// when run outside the grader.
const handInDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// The caps this bounty gates on (competition.yaml): the dossier text holds
// 160 KiB, at most 4 screenshots of 256 KiB each, game/ at most 993
// entries and 48 MiB, every path at most 1,000 UTF-8 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Start from a clean hand-in directory, so nothing stale survives.
// Never delete, rename or chmod the output directory itself: the grader
// mounts it root-owned and the program cannot remove it (EACCES/EPERM).
// Ensure it exists, then remove only the entries inside it.
mkdirSync(handInDir, { recursive: true });
for (const entry of readdirSync(handInDir)) {
  rmSync(join(handInDir, entry), { recursive: true, force: true });
}

// The game and its screenshots, copied as they are.
for (const folder of ['game', 'screenshots']) {
  cpSync(join(repoRoot, folder), join(handInDir, folder), { recursive: true });
  console.log(`EMBERFALL: staged ${folder}/ into ${handInDir}`);
}

// The dossier, built from the staged copy so it matches byte for byte.
const dossier = buildDossier(handInDir, caps);
writeFileSync(join(handInDir, 'dossier.json'), dossier);
console.log(`EMBERFALL: wrote dossier.json (${dossier.length} bytes) — hand-in ready in ${handInDir}`);
