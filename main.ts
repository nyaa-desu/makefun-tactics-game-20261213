// EMBERWATCH entry packager (Node standard library only).
// The game is the static site in game/ beside this file — plain HTML + ES modules,
// no build step, no network. Running this copies game/ and screenshots/ into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json, the summary the judge reads, via the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts        # play locally at http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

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
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`EMBERWATCH: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
  console.log('game/ and screenshots/ copied alongside it. The lantern line is ready.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`EMBERWATCH: dossier refused — ${err.message}`);
    console.error('Fix the named cap (screenshot count/size, game file count/size, or path length) and re-run.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
