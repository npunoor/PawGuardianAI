"""Local CPU breed classifier. Separate from registry identity matching."""
from pathlib import Path
import hashlib
import io
import json
import threading

from PIL import Image, ImageOps, UnidentifiedImageError

EXPECTED_SHA256 = "3b5847561be69273a44f363340393c1e2ac617e90ed4c41cb587b0abcb5e95e3"
BASE = Path(__file__).resolve().parent / "models"
NOTICE = ("Visual candidates from 37 known breeds only. Scores are not pedigree or "
          "identity probabilities. Mixed/unknown breeds and non-animal images may be "
          "misclassified. Human confirmation is required.")
_lock = threading.Lock()
_loaded = None


class ModelUnavailable(RuntimeError):
    pass


def model_files():
    for folder in (BASE / "PawGuardian_AI_Breed_Training_Results", BASE):
        checkpoint = folder / "pawguardian_breed_model.pt"
        metadata = folder / "model_metadata.json"
        if checkpoint.is_file() and metadata.is_file():
            return checkpoint, metadata
    raise ModelUnavailable("Add the trained checkpoint and model_metadata.json to models first.")


def _load():
    global _loaded
    with _lock:
        if _loaded is not None:
            return _loaded
        checkpoint, metadata = model_files()
        try:
            import torch
            from torch import nn
            from torchvision import models
            if hashlib.sha256(checkpoint.read_bytes()).hexdigest() != EXPECTED_SHA256:
                raise ModelUnavailable("Checkpoint does not match the verified training export. Review the model file before loading.")
            with metadata.open(encoding="utf-8") as stream:
                meta = json.load(stream)
            ck = torch.load(checkpoint, map_location="cpu", weights_only=True)
            classes = ck["classes"]
            species = ck["species"]
            if ck["architecture"] != "mobilenet_v3_small":
                raise ValueError("Unexpected model architecture")
            if (len(classes) != 37 or len(set(classes)) != 37 or len(species) != 37
                or classes != meta["labels"] or species != meta["species"]
                or any(s not in ("Cat", "Dog") for s in species)
                or species.count("Cat") != 12):
                raise ValueError("Model label metadata mismatch")
            model = models.mobilenet_v3_small(weights=None)
            model.classifier[-1] = nn.Linear(model.classifier[-1].in_features, len(classes))
            model.load_state_dict(ck["state_dict"], strict=True)
            model.eval()
            transform = models.MobileNet_V3_Small_Weights.DEFAULT.transforms()
            _loaded = (torch, model, transform, classes, species)
            return _loaded
        except ModelUnavailable:
            raise
        except Exception as ex:
            raise ModelUnavailable("Unable to load the verified model. Check CPU PyTorch, Torchvision and model files.") from ex


def predict(raw):
    if not raw or len(raw) > 8 * 1024 * 1024:
        raise ValueError("Choose a single animal image under 8 MB.")
    try:
        with Image.open(io.BytesIO(raw)) as source:
            if source.width * source.height > 16000000:
                raise ValueError("Image is too large; select a photo under 16 megapixels.")
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as ex:
        raise ValueError("Unable to read image. Try a JPEG or PNG.") from ex
    torch, model, transform, classes, species = _load()
    with torch.inference_mode():
        x = transform(image).unsqueeze(0)
        values, indexes = model(x).softmax(dim=1)[0].topk(3)
        values, indexes = values.tolist(), indexes.tolist()
    candidates = [
        {"breed": classes[i], "species": species[i], "score": float(v)}
        for v, i in zip(values, indexes)
    ]
    return {
        "candidates": candidates,
        "uncertain": candidates[0]["score"] < 0.60,
        "notice": NOTICE,
        "model": "MobileNetV3-Small",
    }


if __name__ == "__main__":
    import sys
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python breed_classifier.py PATH_TO_PHOTO")
    print(json.dumps(predict(Path(sys.argv[1]).read_bytes()), indent=2))
