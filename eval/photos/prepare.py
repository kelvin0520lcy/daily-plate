"""Build the photo benchmark into eval/data/photos. Images are never committed.

Usage: python3 eval/photos/prepare.py --atlas "Buku Foto Makanan.pdf"
Needs Pillow, pyarrow and poppler's pdftoppm. The other sets download
themselves (about 360 MB, once).
"""

import argparse
import io
import json
import subprocess
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pyarrow.parquet as parquet
from PIL import Image

HERE = Path(__file__).parent
OUT = HERE.parent / "data" / "photos"
BUCKET = "https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset"
MALAYSIAN = (
    "https://huggingface.co/datasets/lowyisan/malaysian_food_images/resolve/"
    "f64a696b071ce2b97830d7864dfee9f8969e3dac/data/test-00000-of-00001.parquet"
)
FOODSEG = (
    "https://huggingface.co/datasets/EduardoPacheco/FoodSeg103/resolve/"
    "34e1208e14bc3595d544fc8c3f3c6673253fd9ef/data/validation-00000-of-00001.parquet"
)
# Outlines are reduced to this many cells a side. A cell holds a class number.
CELLS = 100
# atlas.json boxes use the page scaled to this size.
PAGE = (640, 458)


def save(image, name, border):
    """Match what the phone sends: a square of at most 1024px, JPEG quality 72."""
    side = max(image.size)
    square = Image.new("RGB", (side, side), border)
    square.paste(image, ((side - image.width) // 2, (side - image.height) // 2))
    if side > 1024:
        square = square.resize((1024, 1024), Image.LANCZOS)
    square.save(OUT / f"{name}.jpg", quality=72, progressive=False)


def atlas(pdf):
    with tempfile.TemporaryDirectory() as tmp:
        for case in json.loads((HERE / "atlas.json").read_text()):
            page = str(case["page"])
            target = Path(tmp) / page
            if not target.with_suffix(".jpg").exists():
                subprocess.run(
                    ["pdftoppm", "-r", "200", "-f", page, "-l", page]
                    + ["-singlefile", "-jpeg", pdf, str(target)],
                    check=True,
                )
            image = Image.open(target.with_suffix(".jpg")).convert("RGB")
            sx, sy = image.width / PAGE[0], image.height / PAGE[1]
            x0, y0, x1, y1 = case["box"]
            crop = image.crop((x0 * sx, y0 * sy, x1 * sx, y1 * sy))
            save(crop, case["id"], (92, 184, 70))


def nutrition5k():
    def fetch(case):
        dish = case["id"].removeprefix("n5k-")
        url = f"{BUCKET}/imagery/realsense_overhead/dish_{dish}/rgb.png"
        with urllib.request.urlopen(url, timeout=60) as reply:
            image = Image.open(io.BytesIO(reply.read())).convert("RGB")
        # The plate is often off-centre, so pad the frame instead of cropping food.
        save(image, case["id"], (32, 32, 32))

    cases = json.loads((HERE / "nutrition5k.json").read_text())
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(fetch, cases))


def download(url, name):
    source = OUT.parent / name
    if not source.exists():
        partial = source.with_suffix(".part")
        urllib.request.urlretrieve(url, partial)
        partial.rename(source)
    return source


def foodseg():
    """Crop to the centre square like the camera, and keep the food outlines."""
    source = download(FOODSEG, "foodseg.parquet")
    table = parquet.read_table(source, columns=["image", "label"])
    outlines = {}
    for case in json.loads((HERE / "foodseg.json").read_text()):
        image, label = (
            Image.open(io.BytesIO(table[key][case["row"]].as_py()["bytes"]))
            for key in ("image", "label")
        )
        side = min(image.size)
        x, y = (image.width - side) // 2, (image.height - side) // 2
        box = (x, y, x + side, y + side)
        save(image.convert("RGB").crop(box), case["id"], (0, 0, 0))
        cells = label.crop(box).resize((CELLS, CELLS), Image.NEAREST)
        outlines[case["id"]] = list(cells.getdata())
    (OUT.parent / "outlines.json").write_text(json.dumps(outlines))


def malaysian():
    source = download(MALAYSIAN, "malaysian.parquet")
    images = parquet.read_table(source, columns=["image"])["image"]
    for case in json.loads((HERE / "malaysian.json").read_text()):
        image = Image.open(io.BytesIO(images[case["row"]].as_py()["bytes"]))
        save(image.convert("RGB"), case["id"], (32, 32, 32))


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--atlas", help="path to the atlas PDF")
    atlas_pdf = args.parse_args().atlas
    OUT.mkdir(parents=True, exist_ok=True)
    nutrition5k()
    malaysian()
    foodseg()
    if atlas_pdf:
        atlas(atlas_pdf)
    print(len(list(OUT.glob("*.jpg"))), "photos in", OUT)
