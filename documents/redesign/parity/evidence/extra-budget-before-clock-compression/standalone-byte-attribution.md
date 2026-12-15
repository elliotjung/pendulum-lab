# Standalone byte attribution

Artifact: `standalone/index.html`

SHA-256: `0c858f60169dd8f518ed891fadecf4a631e6392d3364f0f82a8cdd73b41c3316`

## Exact standalone HTML partition

| Payload | Raw KiB | Isolated gzip KiB | Isolated Brotli KiB | Raw share |
| --- | ---: | ---: | ---: | ---: |
| HTML markup and static copy | 57.2 | 13.0 | 11.0 | 4.0% |
| inlined application JavaScript | 1271.2 | 401.7 | 313.4 | 88.4% |
| inlined application styles | 110.4 | 20.2 | 17.0 | 7.7% |

Raw bytes add exactly to the artifact. Per-part compressed sizes are isolated estimates; the whole-file compressor shares a dictionary across parts.

## Functional module proxy

| Role in modular build | Raw KiB | Gzip KiB | Brotli KiB |
| --- | ---: | ---: | ---: |
| worker runtime | 6482.5 | 2062.9 | 1686.1 |
| other lazy/runtime chunks | 2701.8 | 1049.8 | 894.0 |
| research workbench | 392.6 | 123.5 | 100.6 |
| chaos diagnostics and worker | 273.8 | 82.1 | 70.4 |
| initial workbench shell | 263.6 | 85.8 | 69.7 |
| specialized analysis panels | 232.8 | 76.6 | 66.8 |
| application styles | 174.6 | 34.8 | 29.4 |
| validation surface | 140.4 | 49.3 | 40.4 |
| physics kernels | 107.4 | 33.9 | 28.7 |
| theory surface | 48.8 | 16.4 | 13.9 |

> This proxy identifies functional contributors but is not additive to standalone HTML: single-file bundling changes chunk boundaries and compression dictionaries.
