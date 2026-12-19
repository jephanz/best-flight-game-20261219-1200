// KRAKATAU POST — hand-in program.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier.
// Runs on Node 22 with the standard library only; deterministic output.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeSorted(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) copyTreeSorted(from, to);
    else if (entry.isFile()) cpSync(from, to);
  }
}

function main(): void {
  for (const required of ['game', 'screenshots']) {
    if (!existsSync(join(repoDir, required))) {
      throw new Error('missing required directory: ' + required);
    }
  }
  mkdirSync(outputDir, { recursive: true });
  copyTreeSorted(join(repoDir, 'game'), join(outputDir, 'game'));
  copyTreeSorted(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('KRAKATAU POST: wrote game/, screenshots/ and dossier.json (' +
    dossier.length + ' bytes) to ' + outputDir);
}

main();
