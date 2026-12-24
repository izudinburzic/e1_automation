import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { env } from '../src/utils/env';
import { containsSensitive } from '../src/utils/redact';

const TEXT_EXTENSIONS = new Set([
  '.json',
  '.jsonl',
  '.txt',
  '.md',
  '.xml',
  '.html',
  '.htm',
  '.js',
  '.csv',
  '.log',
  '.trace',
  '.network',
  '.stacks',
]);
const EMBEDDED_ZIP = /data:application\/zip;base64,([A-Za-z0-9+/=]+)/g;

/** Yields every file under a directory. */
function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

/** Extracts the text entries of a zip archive (stored or deflated), keyed by entry name. */
function zipTextEntries(zip: Buffer): Map<string, string> {
  const entries = new Map<string, string>();
  const endOfDirectory = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (endOfDirectory < 0) return entries;
  let offset = zip.readUInt32LE(endOfDirectory + 16);
  const count = zip.readUInt16LE(endOfDirectory + 10);
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(offset + 10);
    const compressedSize = zip.readUInt32LE(offset + 20);
    const nameLength = zip.readUInt16LE(offset + 28);
    const extraLength = zip.readUInt16LE(offset + 30);
    const commentLength = zip.readUInt16LE(offset + 32);
    const localHeader = zip.readUInt32LE(offset + 42);
    const name = zip.toString('utf8', offset + 46, offset + 46 + nameLength);
    const dataStart = localHeader + 30 + zip.readUInt16LE(localHeader + 26) + zip.readUInt16LE(localHeader + 28);
    const data = zip.subarray(dataStart, dataStart + compressedSize);
    if (!/\.(png|jpe?g|webm|gif)$/i.test(name)) {
      entries.set(name, (method === 8 ? inflateRawSync(data) : data).toString('utf8'));
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/** Returns the locations (file or file!entry) under the directories that contain a sensitive value. */
function findLeaks(dirs: string[], values: readonly string[]): string[] {
  const leaks: string[] = [];
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const file of walk(dir)) {
      const extension = extname(file).toLowerCase();
      if (extension === '.zip') {
        for (const [name, text] of zipTextEntries(readFileSync(file))) {
          if (containsSensitive(text, values)) leaks.push(`${file}!${name}`);
        }
        continue;
      }
      if (!TEXT_EXTENSIONS.has(extension)) continue;
      const text = readFileSync(file, 'utf8');
      if (containsSensitive(text, values)) leaks.push(file);
      for (const match of text.matchAll(EMBEDDED_ZIP)) {
        for (const [name, entryText] of zipTextEntries(Buffer.from(match[1] ?? '', 'base64'))) {
          if (containsSensitive(entryText, values)) leaks.push(`${file}!${name}`);
        }
      }
    }
  }
  return leaks;
}

const dirs = process.argv.slice(2);
const values = env.sensitiveValues;
if (dirs.length === 0) {
  console.error('Usage: tsx scripts/check-report-leaks.ts <dir> [dir...]');
  process.exit(2);
}
if (values.length === 0) {
  console.error('No sensitive values configured (TEST_USER_EMAIL etc.); nothing to check against.');
  process.exit(2);
}
const leaks = findLeaks(dirs, values);
if (leaks.length > 0) {
  console.error(`Sensitive values found in ${leaks.length} report file(s); the report must not be published:`);
  leaks.forEach((leak) => {
    console.error(`  ${leak}`);
  });
  process.exit(1);
}
console.log(`No sensitive values found in: ${dirs.join(', ')}`);
