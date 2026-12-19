# PawGuardian AI
## 🚀 Explore PawGuardian AI V3.1

- [🌐 Launch Live Web Application](https://npunoor.github.io/PawGuardianAI/)
- [📊 December 2026 Financial Dashboard](https://npunoor.github.io/PawGuardianAI/december-2026.html)
- [🧠 AI Model Training & Results](./training/)
- [💻 Web Application Source Code](./docs/)
- [🧪 Testing & Verification](./VERIFICATION.md)
- [📚 Data Sources & Credits](./SOURCES.md)

### Key Performance Results

- 97.41% Cat–Dog Classification Accuracy
- 85.34% Top-1 Breed Classification Accuracy
- 37 Supported Breeds
- 32,343 Image Records Across Two Experiments

Public demonstration available without registration.
Individual animal matching requires human confirmation.
The financial dashboard presents an illustrative budget.

**Version 3.1** · 2026 Global OPC 3.0 Innovation and Entrepreneurship Challenge · Season 2  
**Kazi Sifat Noor** · Northwestern Polytechnical University · `OPC2026-MX2Y6J9X`

Has someone already fed this cat? Does it need a follow-up? PawGuardian AI helps campus rescue volunteers compare a photo with saved animal profiles, check the markings and open the relevant care history. If the match is uncertain, the volunteer can leave it unresolved.

The public demo runs in a browser without an account. Photo analysis happens on the device. The quick guide is available in English, Chinese and Bengali.

![PawGuardian AI photo search with Chelsea, the sample cat](./preview.png)

## Try the demo in one minute

1. Open the [live app](https://npunoor.github.io/PawGuardianAI/) and wait for **AI ready**. Select **Analyze photo** to try Chelsea, the sample cat.
2. Review the cat and dog scores and the separate breed suggestions. Select **Save profile**, or open Chelsea in **Registry** if already saved.
3. Add a **Feeding** note with a sample cost of **¥12.50**. Open **Report** for the current month. In a fresh registry, expect one animal, one care note and ¥12.50 in recorded costs. Try **Export CSV**.
4. Return to **Photo search** and analyze the same crop to see the duplicate warning. Try **Review** or **Leave unresolved**. A repeated photo tests duplicate handling only.
5. Delete the sample profile from **Registry** to remove its notes and costs from the report.

On a phone, open the HTTPS link in your regular browser and allow camera access. If live preview fails, try **Choose photo**.

## What changed in V3.1

Phone tests exposed mistakes when the app inferred species from the most likely breed. V3.1 adds a dedicated cat–dog classifier. On the same 3,750 held-out photos, it made **272 fewer errors**, improving accuracy by **7.25 percentage points**.

| Method | Correct | Errors | Accuracy |
|---|---:|---:|---:|
| Species inferred from top breed | 3,381 | 369 | 90.16% |
| Dedicated cat–dog classifier | 3,653 | 97 | **97.41%** |

**The 97.41% result measures cat versus dog classification.** Individual animal matching and real-world phone accuracy remain unmeasured. The two-class model can give a high score even when a photo contains neither animal.

[Species metrics](./training/species_metrics.json) · [Confusion matrices](./training/species_comparison.png) · [Software verification](./VERIFICATION.md) · [Field evaluation plan](./PILOT.md)

## How photo matching works

The volunteer frames one face. The browser resizes the crop to 224 × 224 pixels and runs MobileNetV3-Small locally. The app ranks saved photos using three weighted cosine similarities.

| Visual information | Weight |
|---|---:|
| Final network features | 45% |
| Intermediate features after block 8 | 30% |
| Coat colors in a centered 8 × 8 RGB map | 25% |

Each profile receives its best reference score. The app shows up to three candidates and warns when the top two scores differ by less than 0.05. Lighting, pose, background and the number of reference photos can affect the ranking. A score is not an identity probability. Volunteers confirm each match before adding care notes.

## Training and evaluation

| Experiment | Training | Validation | Test | Total |
|---|---:|---:|---:|---:|
| Oxford-IIIT Pet, 37 breeds | 3,128 | 552 | 3,669 | 7,349 |
| Kaggle cat_dog_all, two species | 17,495 | 3,749 | 3,750 | 24,994 |
| **Image records across both experiments** | **20,623** | **4,301** | **7,419** | **32,343** |

The totals count image records. Repeated animals and overlap between datasets have not been ruled out.

**Breed classification.** The [breed notebook](./training/PawGuardian_AI_Kaggle_Training.ipynb) fine-tuned an ImageNet-pretrained MobileNetV3-Small. On the Oxford test set, top-1 accuracy was **85.34%**, top-3 accuracy was **96.35%** and macro F1 was **0.8517**. The top breed implied the correct species for 98.04% of Oxford test images. That score uses a different test set from the comparison above.

**Species classification.** The [species notebook](./training/PawGuardian_Cat_Dog_Kaggle.ipynb) excluded 12,500 unlabeled files and six exact duplicates. It trained logistic regression on 576 normalized features from the frozen breed network. On the internal holdout, the classifier mislabeled 44 cats and 53 dogs. The benchmark used center crops. A volunteer’s framing can produce different results.

## Monthly costs and funding

The app’s **Report** tab totals care entries in yuan by Beijing calendar month. Blank costs count as zero. Sample entries count too. CSV exports include names, IDs, dates, species, activities and amounts. Photos and free-text notes stay in the browser.

The separate [December 2026 financial dashboard](https://npunoor.github.io/PawGuardianAI/december-2026.html) illustrates how to calculate a donation target.

| December planning example | Amount |
|---|---:|
| Food, supplies, veterinary care, transport and emergency reserve | ¥2,000 |
| Less available funds | −¥500 |
| Less confirmed incoming support | −¥200 |
| **Remaining donation target** | **¥1,300** |

The dashboard is an illustrative plan. It does not collect donations, verify receipts or synchronize with the browser’s care records.

## Privacy and limitations

Each browser profile stores its own records in unencrypted local storage. Anyone using that profile can access them. Clearing browser data can erase records. There is no cloud sync or shared login. Use authorized photos and anonymous notes. Keep personal details and sensitive rescue locations out of the demo and public repository.

## Run locally

Download and extract the repository, then open [PawGuardian_Offline.html](./PawGuardian_Offline.html) in desktop Chrome or Edge. The offline edition includes the model and sample photo. It requires no Python installation or API key.

For local development, run this command from the repository root and open [localhost](http://127.0.0.1:8080/).

```bash
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

## Source code and verification

| Resource | Contents |
|---|---|
| [Web app](./docs/) | GitHub Pages interface, model and browser inference |
| [Training](./training/) | Kaggle notebooks and evaluation results |
| [Tests](./tests/) | Model export, numerical comparisons and browser checks |
| [Research prototype](./legacy/) | Earlier Python implementation and model checkpoint |
| [Photo evaluation](./evaluate_faces.py) | Experimental ranking evaluation using separate animal groups |
| [Data sources and credits](./SOURCES.md) | Dataset provenance, attribution and usage limitations |

For development checks, use Python 3.12, a recent Node.js version with `atob` and a fresh virtual environment.

```bash
python -m pip install -r requirements.txt
python tests/check_export.py
python tests/parity.py
python tests/test_manifest.py
python -m unittest discover -s legacy
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

For the hosted demo test, start the following server in a separate terminal, then run `python tests/public_test.py` in the original terminal. Camera tests use a simulated device.

```bash
python -m http.server 8934 --bind 127.0.0.1 --directory docs
```

To rebuild the model and offline bundle, run `python export_model.py` followed by `python build_offline.py`. Keep the inline code and security hashes in `docs/index.html` synchronized with `docs/app.js` and `docs/style.css`. Publish only the `docs/` folder through GitHub Pages.

## Credits and permissions

Kazi Sifat Noor designed the rescue workflow, ran the training experiments and tested the prototype. ChatGPT and Codex assisted with code, debugging, evaluation and documentation.

The demo uses Chelsea, a CC0 photograph by Stefan van der Walt via scikit-image. The Kaggle listing for cat_dog_all showed an unknown license. Permissions for training and redistribution of learned parameters remain unresolved. See [SOURCES.md](./SOURCES.md) before reuse. No project software license has been selected.

