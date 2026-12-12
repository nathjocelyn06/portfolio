/* Prints deck.html to PDF with headless Chrome, the same way kit.js prints
   the kit's own sheets. The page size comes from @page in deck.css.
   Run: node deck/pdf.js */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pf = process.env.ProgramFiles || 'C:/Program Files';
const pf86 = process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)';
const browser = [
  path.join(pf, 'Google/Chrome/Application/chrome.exe'),
  path.join(pf86, 'Google/Chrome/Application/chrome.exe'),
  path.join(pf, 'Microsoft/Edge/Application/msedge.exe'),
  path.join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
].find(existsSync);
if (!browser) { console.error('no Chrome or Edge found to print with'); process.exit(1); }

const src = path.join(here, 'deck.html');
const dest = path.join(here, 'Nathania Jocelyn Lie_Portfolio.pdf');
const run = spawnSync(browser, [
  '--headless', '--disable-gpu', '--no-pdf-header-footer',
  `--print-to-pdf=${dest}`, '--virtual-time-budget=20000',
  `file:///${src.replace(/\\/g, '/')}`,
], { encoding: 'utf8' });
if (run.status !== 0) { console.error(run.stderr); process.exit(1); }

/* read the size and page count back out of the file, not off the stylesheet */
const bytes = readFileSync(dest, 'latin1');
const box = /\/MediaBox\s*\[([^\]]+)\]/.exec(bytes);
const pages = (bytes.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
const [, , w, h] = box ? box[1].trim().split(/\s+/).map(Number) : [];
console.log(`${path.basename(dest)} — ${pages} pages, ${(w / 72).toFixed(2)} x ${(h / 72).toFixed(2)} in`);
