# ADR 0003: Standalone budget headroom exception and ratchet

- Status: Accepted
- Scope: the Learn/Lab portable `file://` artifact and the legacy rollback artifact
- Decision owner: repository maintainer
- Review trigger: any standalone raw/gzip budget increase or a move below the 85% target

## Context

The portable release is a self-contained offline application. The Learn/Lab
artifact contains its application JavaScript, CSS, and worker programs in one
HTML file. The legacy rollback keeps the original HTML and worker fallback
packaging. Size decisions use exact artifact attribution and preserve the
offline workflows available in each product.

The preferred outcome remains raw and gzip usage at or below 85%. That outcome
is not claimed for the current release line.

## Learn/Lab cutover in S29

The maintainer delegated the size decision during the S29 continuation. The
cutover keeps one double-clickable file with the same Learn/Lab workflows
available offline. It adds eight courses and 86 lessons, the new workspaces,
and the worker programs that execute their experiments and research workflows.

| Artifact | Raw bytes | Gzip bytes | Brotli bytes |
| --- | ---: | ---: | ---: |
| Retained legacy artifact before the accessibility change | 1,473,043 | 445,436 | 347,112 |
| S29 legacy rollback with accessible control name | 1,472,207 | 445,293 | 346,979 |
| Initial S29 Learn/Lab file | 5,893,912 | 3,072,899 | 2,782,979 |
| Optimized S29 Learn/Lab file | 4,147,328 | 1,756,979 | 1,493,722 |
| **Learn/Lab absolute ceilings** | **4,200,000** | **1,780,000** | **1,510,000** |

The optimized file stores repeated byte ranges from 25 worker programs once.
It reconstructs the original programs at startup and creates each worker URL
when requested. The optimized HTML SHA-256
is `d5ac1095917e1bff44b5ab6d735e6252a5317bd921cbe9001422c09c7fd0bcda`.

Delayed worker initialization helps startup. The file still needs to carry the
full programs. A worker-free sizing probe exceeded the legacy caps by itself.
Further minification and shared-module experiments remained above the legacy
caps. Native Brotli decoding did not work on all supported engines in the
portable smoke environment. Moving code into companion files or requiring a
previous PWA installation changes the portable delivery contract. The chosen
packing preserves the delivery contract and saves 1,315,920 gzip bytes from
the first Learn/Lab candidate.

The existing hosted ceilings stay in effect. The budget command gates the new
HTML against the absolute ceilings above and requires exact attribution for
the built file. The 85% headroom target remains open. Artifact measurements and
the before/after attribution reports are indexed in the [S29 execution record](../redesign/stage-runs/S29-progress.md).

## Legacy rollback decision

The current exception is bounded to these ceilings:

| Metric | Accepted ceiling |
| --- | ---: |
| Standalone HTML raw | 1,484,800 bytes |
| Standalone HTML gzip | 445,440 bytes |
| Standalone HTML Brotli | 368,640 bytes |

The rollback smoke enforces these ceilings against the legacy HTML. The S29
rollback includes a localized accessible name for the experiment-goal selector.
It omits Open Graph and Twitter metadata from the local file, which keeps the
new label within the original ceiling. The hosted legacy entry retains that
metadata. The retained legacy artifact remains the reference measurement. The
attribution report for the Learn/Lab budget separates exact HTML payload
classes and includes a same-source modular-build role proxy.

### 2026-08-28 gzip ratchet record

The prior gzip ceiling was 440,320 bytes (430 KiB). After implementing exact
scientific entry, the reference → perturbation → ensemble progression,
versioned experiment sharing, and bilingual question-first guidance, the
feature-complete candidate reached **1,487,066 raw bytes**, **446,894 gzip
bytes**, and **347,839 Brotli bytes**, above the accepted raw and gzip ceilings.
Shared exact-state reading, canonical-control deduplication, stronger Oxc
compression, and artifact-only removal of HTML whitespace and CSS fallbacks
made redundant by unconditional root tokens reduced the release artifact to
**1,470,285 raw bytes**, **444,657 gzip bytes**, and **346,700 Brotli bytes**.
It exceeds the prior gzip ceiling by 4,337 bytes.

Before this change, the portable build removed Vite's unused preload loader,
compacted the generated HTML shell without changing executable behavior,
removed redundant guaranteed-token fallbacks, removed an inactive diagnostic
surface, and condensed duplicated instructional copy. The remaining increase
is a measured user-visible capability cost, not unexamined build noise. The
gzip ceiling is therefore ratcheted by exactly 5 KiB to 445,440 bytes; raw and
Brotli ceilings are unchanged. The exact partition report is
`reports/standalone-byte-attribution.json` for the artifact gated by this
decision.

This does **not** approve the 85% headroom target: the artifact remains an
accepted exception, and the next optimization cycle must restore material
headroom rather than extend this ceiling again.

Any future proposal to increase a ceiling must update this ADR with:

1. before/after raw, gzip, and Brotli bytes;
2. the attribution report for both artifacts;
3. the user-visible capability responsible for the increase;
4. alternatives considered, including delayed initialization or smaller data
   serialization; and
5. a new absolute regression ceiling.

## Consequences

- A passing budget does not mean healthy headroom. Reports label this state
  `accepted-exception`, not `within-target`.
- The exception preserves feature parity for the offline artifact while making
  byte growth visible and bounded.
- The next optimization cycle should first reduce inlined JavaScript and
  duplicated explanatory/sample payloads identified by the attribution report.
