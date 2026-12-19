# PawGuardian AI
**OPC2026-MX2Y6J9X · Kazi Sifat Noor · Northwestern Polytechnical University**

A campus volunteer can compare a face photo with local cat or dog profiles and open the right care record after checking the markings. This is an experimental retrieval tool. It cannot verify identity, pedigree or health.

[Open the public demo](https://npunoor.github.io/PawGuardianAI/) · **Version 3.1** · No login or separate model file required.

![PawGuardian photo search in the browser](preview.png)

## A one-minute demonstration

1. Wait for **AI ready** and select **Analyze photo**. The sample is Chelsea. Inspect the two species scores and the separate breed suggestions. If the models disagree, open **Inspect original breed scores** to see why.
2. Select **Save profile**. Choose **Feeding**, enter a test amount such as 12.50 yuan, write a short note and save.
3. Open **Report**. Check the current month's amount and download the CSV. The export includes profile names, IDs, dates, species, activities and amounts. Photographs and note text stay in the browser.
4. Return to **Photo search**. Analyze the same crop again to see the duplicate warning. Try **Review** and **Leave unresolved**. For a genuine comparison use different sessions and an unfamiliar animal as described in PILOT.md.
5. To remove a test record, open **Registry**, select its care record, then delete that profile. This also removes its entries from the monthly totals.

Each browser profile has its own records. Monthly reports use Beijing calendar dates and user-entered amounts in yuan. Blank costs contribute zero. Record each expense once. Test entries count too. The report cannot verify receipts or consolidate a team's finances.

## Local setup

Open **PawGuardian_Offline.html** in a desktop browser to try the self-contained edition. For phone cameras use the HTTPS demo in a regular browser. Choose photo works without live preview. To run a local server for development, use the repository root.

    python -m http.server 8080 --bind 127.0.0.1 --directory docs

Open http://127.0.0.1:8080 on that computer.

The browser keeps a small registry on one browser origin using localStorage. Anyone with that browser profile can access it. File URLs, hosting domains and devices have separate storage. Data can be lost if storage is cleared. There is no cloud sync, user authentication or automatic face detector. The page has no photo upload service. Browser storage is unencrypted. Avoid simultaneous edits in multiple tabs.

## How it works

The browser uses the bundled fine-tuned MobileNetV3-Small. The JavaScript engine implements convolution, folded batch normalization, squeeze-and-excitation, residuals and classification. No remote ML service is involved. The volunteer frames one face and the app downsamples it to 224 by 224. A low-detail check is a prompt for a better photo. It cannot detect whether the photo contains a pet.

For each reference, the similarity is 0.45 times cosine similarity of final pooled neural features plus 0.30 times cosine similarity of intermediate pooled features after feature block 8 plus 0.25 times cosine similarity of centered 8 by 8 RGB maps. The highest scoring reference represents each profile. Up to three profiles appear. A margin under 0.05 triggers a close-score warning. These are provisional design choices. More references can favor one profile. Pose, lighting and backgrounds can dominate. The network learned breeds, with no training on individual identities. Breed names never determine the identity shortlist. The 0.60 breed warning does not detect unfamiliar animals.

## Evidence

The added two-class logistic regression uses 576 normalized pooled features from the frozen breed network. It was trained on 17,495 images and selected using 3,749 validation images. On a separate internal holdout of 3,750 labeled cat_dog_all images, the previous top-breed species method got 3,381 right (90.16%) and the new model got 3,653 right (97.41%). This evaluation uses center crops. The 80% review threshold is a provisional display rule, and the benchmark uses the top class on all test images. The app can confidently misclassify unrelated objects. It does not authenticate individual animals.

The coefficients are embedded in docs/app.js and docs/index.html. The species notebook uses the original checkpoint under legacy/models as an additional input. See training/species_metrics.json and training/species_comparison.png. The second dataset's license was shown as unknown. Check permissions before redistribution.

The original PyTorch run used Oxford-IIIT Pet with 3,128 training, 552 validation and 3,669 test photographs. The held-out breed results were 3,131 correct first choices (85.34%), 96.35% top three from the training JSON, and 0.8517 macro F1. Species derived from breed was correct for 3,597 images (98.04%). These values do not estimate accuracy for a volunteer's crop or an individual animal. The browser crop and resampling differ from Torchvision's evaluation transform.

* **docs/** contains the static GitHub Pages app, JS model parameters, local sample and source. **build_offline.py** rebuilds the single-page offline edition without third-party Python packages.
* **training/** contains the two Kaggle notebooks. Datasets are obtained separately. The included results come from the supplied run. Rerunning on different hardware or package versions can change results and hashes.
* **legacy/** preserves the earlier Python API, camera UI, HOG/color baseline, optional DINOv2 path, checkpoint and measured Kaggle outputs. It uses its own SQLite registry. Keep it on loopback. To use this research baseline install requirements.txt from the root, change into legacy and run python server.py. Optional DINOv2 needs transformers, external weights and separate validation. The static browser demo is independent.
* **export_model.py** rebuilds docs/model.js from the hash-checked CPU checkpoint. A new training run produces a different checkpoint. Inspect its provenance and class order before updating the hash in legacy/breed_classifier.py.
* **evaluate_faces.py** runs the browser scorer in Node on separate development and test groups. See PILOT.md. **VERIFICATION.md** records software checks.

## Reproduction

Use Python 3.12 and recent Node.js with atob. Create a fresh virtual environment and use its interpreter for these commands. Install a CPU torch/torchvision pair from the official PyTorch CPU index first if appropriate. The browser demo runs without any of these packages.

    python -m pip install -r requirements.txt
    python tests/check_export.py
    python tests/parity.py
    python tests/test_manifest.py
    python -m unittest discover -s legacy
    python -m pip install playwright
    python -m playwright install chromium
    python tests/browser.py
    python tests/public_test.py

Run tests/public_test.py with the server running on port 8934 or set DEMO_URL to your own local server. Set CHROMIUM to an installed Chromium executable if needed. DEMO_URL overrides the default docs/index.html file for the browser test. Camera tests use a simulated device. To regenerate the bundle run python export_model.py and then python build_offline.py.

## Publication and credits

Publish only the docs directory as a static website. Do not expose the Python server or add a registry, personal photos, documents, .venv or private manifests to version control. Avoid hosting unrelated apps on the same browser origin. See SOURCES.md. This package supplies source for review. No new software license has been selected.


## Mobile startup update

The hosted page initializes photo selection and preview before downloading the model. Wait for AI ready before analysis. If live preview fails, use the phone's native camera option or choose an existing image. In-app browsers may need to open the link externally. No records are transferred between browsers.

The small web entry point in docs/index.html includes the code from docs/app.js and docs/style.css with CSP hashes. Keep the two copies in sync. For offline use run python build_offline.py from the root. It checks that both copies agree and embeds the model and sample. The offline copy needs no server. Publish the docs folder on GitHub Pages.
