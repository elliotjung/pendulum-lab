import { readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { minifyStandaloneHtml } from './standalone-html-minify.mjs';

function encodeWorkerArchive(input) {
  // Workers duplicate large stretches of the same compiled kernels. Refer back
  // to byte ranges beyond gzip's own 32 KiB window before compressing the archive.
  const blocks = [];
  const latest = new Uint32Array(1 << 20);
  const previous = new Uint32Array(input.length);
  const hash = (position) =>
    (Math.imul(input.readUInt32LE(position), 0x9e3779b1) ^ Math.imul(input.readUInt32LE(position + 4), 0x85ebca6b)) >>>
    12;
  let literalStart = 0;
  let position = 0;
  while (position + 8 <= input.length) {
    const bucket = hash(position);
    let matchStart = -1;
    let matchLength = 0;
    for (
      let candidate = latest[bucket] - 1, attempts = 0;
      candidate >= 0 && attempts < 32;
      candidate = previous[candidate] - 1, attempts += 1
    ) {
      const distance = position - candidate;
      if (distance < 32_768) continue;
      if (
        input.readUInt32LE(candidate) !== input.readUInt32LE(position) ||
        input.readUInt32LE(candidate + 4) !== input.readUInt32LE(position + 4)
      )
        continue;
      const limit = Math.min(distance, input.length - position);
      let matched = 8;
      while (matched < limit && input[candidate + matched] === input[position + matched]) matched += 1;
      if (matched < 16 || matched <= matchLength) continue;
      matchStart = candidate;
      matchLength = matched;
    }
    if (matchLength > 0) {
      if (literalStart < position) blocks.push(input.toString('base64', literalStart, position));
      blocks.push([matchStart, matchLength]);
      literalStart = position + matchLength;
    }
    const nextPosition = position + (matchLength || 1);
    for (; position < nextPosition && position + 8 <= input.length; position += 1) {
      const bucket = hash(position);
      previous[position] = latest[bucket];
      latest[bucket] = position + 1;
    }
    position = nextPosition;
  }
  if (literalStart < input.length) blocks.push(input.toString('base64', literalStart));
  return [input.length, blocks];
}

// This function also runs inside the generated HTML and uses only browser APIs.
function decodeWorkerArchive(byteLength, blocks) {
  const output = new Uint8Array(byteLength);
  let written = 0;
  for (const block of blocks) {
    if (typeof block === 'string') {
      const bytes = Uint8Array.from(atob(block), (char) => char.charCodeAt(0));
      output.set(bytes, written);
      written += bytes.length;
    } else {
      const [start, length] = block;
      output.copyWithin(written, start, start + length);
      written += length;
    }
  }
  if (written !== byteLength) throw new Error('Incomplete standalone worker archive');
  return output;
}

const args = process.argv.slice(2);
const rollback = args.length === 1 && args[0] === '--rollback';
if (!rollback && args.length > 0) throw new Error('Usage: copy-css-into-standalone.mjs [--rollback]');

const directory = rollback ? 'tmp/standalone-rollback' : 'standalone';
const builtPath = join(directory, rollback ? 'legacy.html' : 'app.html');
let html = await readFile(builtPath, 'utf8');
if (rollback) {
  // Social preview metadata belongs to the hosted legacy entry, not the local HTML file.
  html = html.replace(/<meta\s+(?:name|property)="(?:og|twitter):[^"]+"[^>]*>/g, '');
}

// Vite leaves the legacy shell's public-path stylesheets outside the bundle.
const linkRe = /<link[^>]*rel="stylesheet"[^>]*href="\.\/(css\/[^"]+\.css)"[^>]*>/gi;
const matches = [...html.matchAll(linkRe)];
for (const m of matches) {
  const cssPath = m[1];
  let css = '';
  try {
    css = await readFile(cssPath, 'utf8');
  } catch {
    continue; // leave the link if the file is missing
  }
  html = html.replace(m[0], `<style data-inlined-from="${cssPath}">\n${css}\n</style>`);
}

const workerFiles = (await readdir(directory)).filter((name) => name.endsWith('.worker.js')).sort();
if (!rollback) {
  if (!workerFiles.length || !html.includes('__pendulumPortableWorkerUrl(')) {
    throw new Error('Learn/Lab standalone output is missing its worker URL hooks or generated workers');
  }
  const sources = Object.fromEntries(
    await Promise.all(workerFiles.map(async (name) => [name, await readFile(join(directory, name), 'utf8')]))
  );
  const workerBytes = Buffer.from(JSON.stringify(sources));
  const archive = encodeWorkerArchive(workerBytes);
  if (!workerBytes.equals(decodeWorkerArchive(...archive))) {
    throw new Error('Standalone worker archive did not reproduce the emitted programs');
  }
  const payload = gzipSync(JSON.stringify(archive), { level: 9 }).toString('base64');
  const moduleScript = /<script\b(?=[^>]*\btype="module")[^>]*>/i;
  if (!moduleScript.test(html)) throw new Error('Learn/Lab standalone output is missing its inline module');
  // Decode the generated programs locally. A cached blob URL per worker keeps
  // the existing worker factories and cancellation behavior available on file:.
  const loader = `
const portableWorkerBytes = Uint8Array.from(atob("${payload}"), (char) => char.charCodeAt(0));
const portableWorkerStream = new Blob([portableWorkerBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
${decodeWorkerArchive.toString()}
const portableWorkerArchive = await new Response(portableWorkerStream).json();
const portableWorkerSources = JSON.parse(new TextDecoder().decode(decodeWorkerArchive(...portableWorkerArchive)));
const portableWorkerUrls = new Map();
// Vite emitted these workers as self-contained IIFEs. Chromium rejects blob
// module workers from the portable page's opaque file: origin.
function Worker(url, options) {
  return new globalThis.Worker(url, { ...options, type: 'classic' });
}
function __pendulumPortableWorkerUrl(name) {
  if (!Object.hasOwn(portableWorkerSources, name)) throw new Error('Missing standalone worker: ' + name);
  if (!portableWorkerUrls.has(name)) {
    portableWorkerUrls.set(name, URL.createObjectURL(new Blob([portableWorkerSources[name]], { type: 'text/javascript' })));
  }
  return portableWorkerUrls.get(name);
}
`;
  html = html.replace(moduleScript, (tag) => tag + loader);
}

await writeFile(join(directory, 'index.html'), minifyStandaloneHtml(html), 'utf8');
await rm(builtPath);
if (!rollback) await Promise.all(workerFiles.map((name) => rm(join(directory, name))));

console.log(
  `Wrote ${directory}/index.html (${workerFiles.length} ${rollback ? 'sibling' : 'embedded'} worker programs)`
);
