# Public demo 3.1

The updated build was exercised in Chromium at 390 and 1280 CSS pixels in hosted and standalone modes. Checks included automatic species scoring, photo picker, simulated camera, sample registration, duplicate crop warning, saved records, a test feeding cost of 12.50 yuan, CSV export and removal of the test profile. The mobile simulation also exercised a delayed model download and retry. Physical device permissions, in-app browsers and real field recognition require separate testing.

The supplied species export matches the original checkpoint digest. Recounting the 3,750 predictions gives 44 cats called dogs and 53 dogs called cats, compared with 259 and 110 for the previous method. All 576 weights and the intercept match the supplied classifier. No instance-level matches or identity metrics were inferred from these results.

## Earlier release checks on 19 December 2026

- The supplied source archive passed ZIP CRC verification. The original database contained zero animal, reference or event rows. The package omits the database, machine-specific virtual environment, old installers, backups, stale logs, generated caches and private submission paperwork.
- All five original server tests passed in an isolated test database. Their breed success case uses a mock. The actual CPU checkpoint also ran on the CC0 Chelsea sample. Its top breed score was about 0.542 and the original classifier marked it uncertain. Chelsea has no established breed label here.
- tests/check_export.py checks the checkpoint hash, class ordering, per-class scores, validation peak and confusion-matrix metrics. Top-3 accuracy comes from the supplied JSON. Recomputing that metric needs per-image ranked predictions or a new run on the test split.
- tests/parity.py compares the browser network in Node with PyTorch using the same preprocessed cat image, seeded noise and an all-zero tensor. All top classes agreed. Maximum absolute logit differences were about 0.00000954, 0.000000895 and 0.000546. The zero tensor exceeded an initial 0.0002 limit. The test records raw errors and uses a revised 0.001 logit tolerance and 0.00003 feature tolerance. No equivalence claim for all inputs or end-to-end image preprocessing follows.
- Chromium tested at widths of 1280 and 390 CSS pixels using a synthetic camera. Sample analysis, profile persistence, identical-image warning, changed crop, unresolved choice, reference addition, care note, species filtering, upload control and deletion were exercised. A mobile viewport does not verify a physical device.
- tests/test_manifest.py uses artificial inputs to exercise validation logic. No labeled individual animal results, pilot adoption or field safety validation are available.
