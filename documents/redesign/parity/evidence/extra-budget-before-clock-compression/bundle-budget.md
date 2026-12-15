# Bundle Budget

Status: **FAIL**

| Delivery role | Actual KiB | Budget KiB | Usage | Status |
| --- | ---: | ---: | ---: | :---: |
| initial JS raw | 250.6 | 760.0 | 33.0% | PASS |
| initial JS gzip | 81.0 | 210.0 | 38.6% | PASS |
| initial JS brotli | 65.7 | 180.0 | 36.5% | PASS |
| largest non-initial JS raw | 926.1 | 520.0 | 178.1% | OVER |
| largest non-initial JS gzip | 294.2 | 135.0 | 217.9% | OVER |
| largest non-initial JS brotli | 230.6 | 115.0 | 200.5% | OVER |
| initial CSS raw | 110.5 | 140.0 | 79.0% | PASS |
| initial CSS gzip | 20.3 | 32.0 | 63.4% | PASS |
| initial CSS brotli | 17.1 | 26.0 | 65.6% | PASS |
| standalone HTML raw | 1438.8 | 1450.0 | 99.2% | PASS |
| standalone HTML gzip | 435.1 | 435.0 | 100.0% | OVER |
| standalone HTML brotli | 339.2 | 360.0 | 94.2% | PASS |

## Non-initial JavaScript total

- Raw: 10393.0 KiB
- Gzip: 3499.3 KiB
- Brotli: 2904.9 KiB

## Standalone 15% headroom policy

- Status: **ACCEPTED EXCEPTION**
- Decision record: `documents/adr/0003-standalone-budget-headroom.md`
- Raw, gzip, and Brotli are all evaluated; an accepted exception is not reported as target compliance.
- Exact attribution: `reports/standalone-byte-attribution.json` and `.md`.

This report is deterministic for a fixed build: it intentionally contains no timestamp or runner-specific path.
