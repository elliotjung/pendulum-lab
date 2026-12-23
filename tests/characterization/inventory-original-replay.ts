/** Replay immutable S01 inputs while checking the explicit S28 and S29 source changes. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildInventory, inventoryFiles, type Inventory } from '../../scripts/redesign/inventory';
import cutover from './inventory-s29-inputs.json';

// The cutover replay reads and verifies both the current and immutable input trees.
export const INVENTORY_REPLAY_TIMEOUT_MS = 120_000;

const originalInputs = [
  {
    path: 'src/app/SimulationClock.ts',
    blob: '965d58020a3511cf095868591407143baa4edea7',
    originalSha256: '774773472c1b0fcc66fffc307cc72e1c0781400da38fa49d837501a9fcb723d7',
    currentSha256: 'f1198ad55f87fde974c0119bccd58c4f6e4e73d8cd648a900879b8f5a8bc6327'
  },
  {
    path: 'scripts/copy-legacy-assets.mjs',
    blob: '1e31f46f77a649e9d518f9015cc74ccba4a2bfe8',
    originalSha256: '160fbc530dc74ba35c40c83f483c03f0833bb9b2bbaa077708b8c83a799c4e17',
    currentSha256: 'b216624c9097dcd6a7a31b7008f37f1a88069bdababe6fb2bfc4886241d1bd41'
  },
  {
    path: 'scripts/public-vitest-report.mjs',
    blob: '396bf1b6a5ab27b9a81588156a519daea68a70aa',
    originalSha256: 'da24ac815b49997ee79d4278ec6f26f0e8d508dc2895655b6b2269630beb45e8',
    currentSha256: 'f9830bcf4746607297e6c88aae95ac56a634ad9b67c7cdda9163a91b01afdfee'
  }
] as const;
const sha256 = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');

function readPreCutoverInputs(root: string, names: readonly string[]): ReadonlyMap<string, Buffer> {
  assert.match(cutover.beforeCutover, /^[0-9a-f]{40}$/);
  const objects = execFileSync('git', ['cat-file', '--batch'], {
    cwd: root,
    input: names.map((name) => `${cutover.beforeCutover}:${name}\n`).join('')
  });
  let offset = 0;
  const inputs = new Map<string, Buffer>();
  for (const name of names) {
    const headerEnd = objects.indexOf(10, offset);
    assert.ok(headerEnd > offset, `Missing Git blob header: ${name}`);
    const header = objects.toString('ascii', offset, headerEnd);
    const match = /^[0-9a-f]{40} blob (\d+)$/.exec(header);
    assert.ok(match, `Missing immutable pre-cutover blob: ${name}`);
    const bodyEnd = headerEnd + 1 + Number(match[1]);
    assert.equal(objects[bodyEnd], 10, `Invalid Git blob framing: ${name}`);
    inputs.set(name, objects.subarray(headerEnd + 1, bodyEnd));
    offset = bodyEnd + 1;
  }
  assert.equal(offset, objects.length);
  return inputs;
}

/** The caller owns this newly created empty fixture and its existing containment-checked cleanup. */
export function replayOriginalInventoryInputs(
  repositoryRoot: string,
  emptyFixtureRoot: string,
  current: Inventory
): Inventory {
  const root = path.resolve(repositoryRoot),
    target = path.resolve(emptyFixtureRoot);
  assert.equal(path.dirname(target), path.resolve(os.tmpdir()));
  assert.match(path.basename(target), /^pendulum-(?:s01-inventory|s24-inventory-projection)-/);
  assert.equal(lstatSync(target).isSymbolicLink(), false);
  assert.deepEqual(readdirSync(target), []);
  const baselineJson = readFileSync(path.join(root, 'documents/redesign/baseline/inventory.json')),
    baselineMarkdown = readFileSync(path.join(root, 'documents/redesign/baseline/inventory.md')),
    baseline = JSON.parse(baselineJson.toString('utf8')) as Inventory,
    names = inventoryFiles(root),
    expectedNames = baseline.files.map((file) => file.ownerFile).sort();
  assert.equal(cutover.schema, 'pendulum-inventory-cutover/v1');
  assert.equal(expectedNames.length, 883);
  const baselineByPath = new Map(baseline.files.map((file) => [file.ownerFile, file]));
  const currentByPath = new Map(current.files.map((file) => [file.ownerFile, file]));
  const additions = new Map(Object.entries(cutover.addedInputSha256));
  const expectedCurrentNames = [...expectedNames, ...additions.keys()].sort();
  // Only the exact additions declared in S29 join the current inventory.
  assert.deepEqual(names, expectedCurrentNames);
  assert.deepEqual(current.files.map((file) => file.ownerFile).sort(), expectedCurrentNames);
  for (const [name, digest] of additions) {
    assert(!baselineByPath.has(name), `Additive input is already in S01: ${name}`);
    assert.match(digest, /^[0-9a-f]{64}$/);
    assert.equal(currentByPath.get(name)?.sha256, digest, `Changed S29 additive input: ${name}`);
  }
  const exceptions = JSON.parse(
    readFileSync(path.join(root, 'documents/redesign/parity/S28-preservation-exceptions.json'), 'utf8')
  ) as {
    exceptions: { path: string; baselineSha256: string; currentSha256: string; before: { gitBlob: string } }[];
  };
  assert.deepEqual(
    exceptions.exceptions.map((entry) => entry.path).sort(),
    originalInputs.map((entry) => entry.path).sort()
  );
  const exception28ByPath = new Map<string, string>(originalInputs.map((entry) => [entry.path, entry.currentSha256]));
  const changes29 = Object.entries(cutover.changedInputSha256);
  const changed29Paths = changes29.map(([name]) => name);
  const changed = new Set([...exception28ByPath.keys(), ...changed29Paths]);
  const cutoverChanges = current.files.flatMap((file) => {
    if (additions.has(file.ownerFile)) return [];
    const frozen = baselineByPath.get(file.ownerFile)!;
    const previous = exception28ByPath.get(file.ownerFile) ?? frozen.sha256;
    return file.sha256 === previous ? [] : [[file.ownerFile, file.sha256]];
  });
  assert.deepEqual(cutoverChanges, changes29, 'Current baseline input changes differ from the S29 cutover ledger');
  for (const file of current.files) {
    if (changed.has(file.ownerFile) || additions.has(file.ownerFile)) continue;
    assert.equal(file.bytes, baselineByPath.get(file.ownerFile)!.bytes, `Changed input byte count: ${file.ownerFile}`);
  }
  // New build-only imports remain visible in the current inventory. The immutable replay
  // only needs the resolved non-inventory files that existed in the frozen input graph.
  const scanned = new Set(expectedNames);
  assert.deepEqual(
    current.imports.filter((edge) => !changed.has(edge.ownerFile) && !additions.has(edge.ownerFile)),
    baseline.imports.filter((edge) => !changed.has(edge.ownerFile)),
    'Resolved import graph changed outside the declared cutover inputs'
  );
  const support = [
    ...new Set(baseline.imports.flatMap((edge) => (edge.target && !scanned.has(edge.target) ? [edge.target] : [])))
  ];
  const originals = readPreCutoverInputs(root, changed29Paths);
  const relocatedApp = readFileSync(path.join(root, 'legacy.html'), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(relocatedApp, originals.get('app.html')?.toString('utf8'), 'The rollback shell diverged from S28');
  for (const name of [...expectedNames, ...support]) {
    const destination = path.resolve(target, name);
    assert.ok(destination.startsWith(`${target}${path.sep}`));
    mkdirSync(path.dirname(destination), { recursive: true });
    const original = originals.get(name);
    if (original) writeFileSync(destination, original);
    else copyFileSync(path.join(root, name), destination);
  }
  for (const input of originalInputs) {
    const ledger = exceptions.exceptions.find((entry) => entry.path === input.path)!;
    assert.equal(ledger.before.gitBlob, input.blob);
    assert.equal(ledger.baselineSha256, input.originalSha256);
    assert.equal(ledger.currentSha256, input.currentSha256);
    assert.equal(baseline.files.find((entry) => entry.ownerFile === input.path)!.sha256, input.originalSha256);
    const preCutover = originals.get(input.path) ?? readFileSync(path.join(root, input.path));
    const actual = preCutover.toString('utf8').replaceAll('\r\n', '\n');
    assert.equal(sha256(actual), input.currentSha256, `Current declared exception changed: ${input.path}`);
    const original = execFileSync('git', ['cat-file', 'blob', input.blob], { cwd: root });
    assert.equal(sha256(original), input.originalSha256);
    writeFileSync(path.join(target, input.path), original);
  }
  const replay = buildInventory(target);
  assert.deepEqual(inventoryFiles(target), expectedNames);
  assert.deepEqual(readFileSync(path.join(root, 'documents/redesign/baseline/inventory.json')), baselineJson);
  assert.deepEqual(readFileSync(path.join(root, 'documents/redesign/baseline/inventory.md')), baselineMarkdown);
  return replay;
}
