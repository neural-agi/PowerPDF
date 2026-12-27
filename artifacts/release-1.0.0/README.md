# ByteTrim 1.0.0 production evidence

See ../../store/validation.md for the complete release report and ../../docs/deployment.md for operational instructions.

production-audit.json contains actual Chrome HTTPS results, six output downloads, PDF reopening results, installability diagnostics, metadata, asset checks, service-worker caches, twelve axe scans and 36 responsive screenshots. screenshots/ also contains the 1.0.0 settings capture. ../../store/screenshots contains six actual 1920 × 1440 production captures.

A single observed initial navigation had responseEnd 537.6 ms, DOMContentLoaded 1205.6 ms and load 1206.1 ms in the recorded environment. These are one-run browser navigation timings without controlled network throttling, not a performance guarantee.

The main JS bundle is 370.51 kB (115.03 kB gzip); the lazy PDF chunk is 436.97 kB (181.36 kB gzip); the worker is 6.80 kB and CSS is 27.92 kB (5.76 kB gzip). Build output reports 22 precache entries. The activated cache held 18 unique asset URLs. All expensive image and PDF processing code is unchanged in this phase.
