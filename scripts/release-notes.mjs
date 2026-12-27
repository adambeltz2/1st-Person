// Print the CHANGELOG.md section for one version, or write it to a file.
// Usage: node scripts/release-notes.mjs <version> [outFile]
//   <version> may be "1.1.0" or "v1.1.0".
import { readFileSync, writeFileSync } from 'node:fs';

const raw = process.argv[2];
if (!raw) {
  console.error('usage: node scripts/release-notes.mjs <version> [outFile]');
  process.exit(1);
}
const version = raw.replace(/^v/, '');
const lines = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8').split('\n');
const start = lines.findIndex((line) => line.startsWith(`## [${version}]`));
if (start < 0) {
  console.error(`No "## [${version}]" section in CHANGELOG.md`);
  process.exit(1);
}
let end = lines.findIndex((line, i) => i > start && /^## \[/.test(line));
if (end < 0) end = lines.length;
const body = lines.slice(start + 1, end).join('\n').trim();
if (!body) {
  console.error(`The "## [${version}]" section in CHANGELOG.md is empty`);
  process.exit(1);
}
const header = `DUST & BONE v${version}\n\n`;
if (process.argv[3]) {
  writeFileSync(process.argv[3], header + body + '\n');
  console.log(`Wrote release notes for v${version} to ${process.argv[3]}`);
} else {
  console.log(header + body);
}
