// Astral Charter — the entry program (Node 22, standard library only). It hands the
// game in: it copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice in the grader and both runs must write the same bytes, so
// it reads only this repository and writes only deterministic output.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse an
// entry the scorer would refuse (too many or too large screenshots; game/ over its
// file, byte or path caps; game/ counting beside /output's own 1000-entry cap).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// ---- refusal reporting: every reason buildDossier would refuse, in one report ----

type Entry = { path: string; bytes: number; dir: boolean };

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, shown: string, found: string[]): { name: string; dir: boolean }[] {
  try {
    return readdirSync(path, { withFileTypes: true }).map((e) => ({ name: e.name, dir: e.isDirectory() }));
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/** Walk `root` under `dir` depth-first, collecting every entry with its size. */
function walkTree(dir: string, root: string, found: string[]): Entry[] {
  const entries: Entry[] = [];
  const visit = (rel: string) => {
    const abs = rel === '' ? join(dir, root) : join(dir, root, rel);
    for (const e of readDir(abs, rel === '' ? `${root}/` : `${root}/${rel}/`, found)) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: ${root}/${path} is a path of ${Buffer.byteLength(path).toLocaleString('en-US')} bytes (max ${GAME_PATH_MAX_BYTES.toLocaleString('en-US')})`);
      }
      const st = lstatSync(join(dir, root, path));
      if (st.isDirectory()) {
        entries.push({ path, bytes: 0, dir: true });
        visit(path);
      } else if (st.isFile()) {
        entries.push({ path, bytes: st.size, dir: false });
      } else {
        found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }
    }
  };
  visit('');
  return entries;
}

function checkGame(dir: string, caps: DossierCaps, found: string[]): void {
  if (!isDir(join(dir, 'game'))) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
    return;
  }
  const entries = walkTree(dir, 'game', found);
  if (entries.length > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${entries.length.toLocaleString('en-US')} files and directories (max ${caps.game_max_files.toLocaleString('en-US')})`);
  }
  const files = entries.filter((e) => !e.dir);
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > caps.game_max_bytes) {
    const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
      .map((f) => `game/${f.path} (${f.bytes.toLocaleString('en-US')} bytes)`);
    found.push(`dossier cap: game/'s files come to ${total.toLocaleString('en-US')} bytes (max ${caps.game_max_bytes.toLocaleString('en-US')}); the largest: ${largest.join(', ')}`);
  }
  const index = files.find((f) => f.path === 'index.html');
  if (entries.some((e) => e.dir && e.path === 'index.html')) {
    found.push('dossier: game/index.html is a directory, not the page');
  } else if (!index) {
    found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${index.bytes.toLocaleString('en-US')} bytes (max ${INDEX_HTML_MAX_BYTES.toLocaleString('en-US')})`);
  }
}

function checkShots(dir: string, caps: DossierCaps, found: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }
  const names = readDir(shotsDir, 'screenshots/', found)
    .filter((e) => !e.dir && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${names.length} files (max ${maxShots}): ${names.join(', ')}`);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (bytes > maxBytes) {
      found.push(`dossier cap: screenshots/${name} is ${bytes.toLocaleString('en-US')} bytes (max ${maxBytes.toLocaleString('en-US')})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
}

/** Every refusal buildDossier would make of `dir`, one line each, where buildDossier itself stops at the first. */
function allRefusals(dir: string, err: Error): string[] {
  const found: string[] = [];
  try {
    checkGame(dir, caps, found);
    checkShots(dir, caps, found);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return [`main.ts: no dossier.json written: ${err.message}`];
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ];
}

function refusalReport(dir: string, err: Error): string {
  return allRefusals(dir, err).join('\n');
}
