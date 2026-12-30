"""Summarise protein powder labels from USDA FoodData Central's branded foods.

USDA's reviewed records hold no plain whey isolate, casein or pea powder, so
these values are the middle of what brands print. Each brand counts once,
whatever number of flavours it sells.

    python3 tools/protein-powders.py FoodData_Central_branded_food_csv_2026-10-29.zip
"""
import csv
import hashlib
import io
import json
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from statistics import median

release = "2026-10-29"
archive = Path(sys.argv[1])
digest = hashlib.sha256()
with archive.open("rb") as file:
    for block in iter(lambda: file.read(1 << 20), b""):
        digest.update(block)
if digest.hexdigest() != "8083c1ee3d64d34b2ce5339bfca691b5c46cc675e51a938a64cb7c7eb9eab5e5":
    raise ValueError("Unreviewed USDA archive")
source = zipfile.ZipFile(archive)
csv.field_size_limit(10**8)


def rows(name):
    path = "FoodData_Central_branded_food_csv_" + release + "/" + name + ".csv"
    table = csv.reader(io.TextIOWrapper(source.open(path), encoding="utf-8", errors="replace"))
    header = next(table)
    return header, table


categories = {"Energy, Protein & Muscle Recovery Drinks", "Powdered Drinks"}
animal = re.compile(r"whey|casein|milk protein|egg|collagen|beef")


def kind(ingredients):
    """Name a powder by its protein, or return nothing for a mixed one."""
    text = ingredients.lower()
    # The protein has to come first, before any sweetener, oats or water.
    lead = text[:60]
    if re.search(r"maltodextrin|oat|water|sugar", lead.split(",")[0]):
        return None
    if re.search(r"casein(?!ate)", lead) and "whey" not in lead:
        return "Casein protein powder"
    if "whey" in lead:
        if re.search(r"casein|milk protein|soy protein|egg", text):
            return None
        if "concentrate" in text:
            return "Whey protein powder"
        if "whey protein isolate" in lead:
            return "Whey protein isolate"
        return None
    if animal.search(text):
        return None
    if re.search(r"soy protein", lead):
        return "Soy protein powder"
    if re.search(r"pea protein|rice protein|plant.{0,12}protein", lead):
        return "Plant protein powder"
    return None


header, table = rows("branded_food")
col = {name: header.index(name) for name in header}
labels = {}
for row in table:
    if row[col["branded_food_category"]] not in categories:
        continue
    if row[col["serving_size_unit"]].lower() not in ("g", "grm"):
        continue
    grams = float(row[col["serving_size"]] or 0)
    name = kind(row[col["ingredients"]])
    # Ready-made drinks and sample sizes are not a scoop of powder.
    if name and 15 <= grams <= 60:
        labels[row[0]] = dict(kind=name, brand=row[col["brand_owner"]].strip().lower(), grams=grams,
                              scoop=row[col["household_serving_fulltext"]].strip().lower())

mapping = {"1003": "protein", "1004": "fat", "1005": "carbs", "1008": "energy", "1079": "fibre",
           "1093": "sodium", "1258": "saturatedFat", "2000": "sugar"}
header, table = rows("food_nutrient")
food, nutrient, amount = (header.index(name) for name in ("fdc_id", "nutrient_id", "amount"))
values = defaultdict(dict)
for row in table:
    if row[nutrient] in mapping and row[food] in labels and row[amount]:
        values[row[food]][mapping[row[nutrient]]] = float(row[amount])

brands = defaultdict(lambda: defaultdict(list))
for code, label in labels.items():
    found = values[code]
    if not {"energy", "protein", "fat", "carbs"} <= found.keys():
        continue
    # Skip labels whose calories cannot come from their protein, carbs and fat.
    expected = 4 * (found["protein"] + found["carbs"]) + 9 * found["fat"]
    if found["protein"] < 30 or found["protein"] > 95 or abs(expected - found["energy"]) > 0.2 * found["energy"]:
        continue
    brands[label["kind"]][label["brand"]].append((label, found))

result = []
for name in ("Whey protein powder", "Whey protein isolate", "Casein protein powder", "Soy protein powder", "Plant protein powder"):
    makers = brands[name]
    middle = {}
    for key in mapping.values():
        each = [median(v[key] for _, v in products if key in v) for products in makers.values()
                if any(key in v for _, v in products)]
        if len(each) >= max(5, len(makers) / 2):
            middle[key] = each
    protein = sorted(middle["protein"])
    scoops = [median(l["grams"] for l, _ in p if re.match(r"(1|one)\b.*scoop", l["scoop"])) for p in makers.values()
              if any(re.match(r"(1|one)\b.*scoop", l["scoop"]) for l, _ in p)]
    result.append(dict(
        name=name,
        values={key: round(median(each), 0 if key in ("energy", "sodium") else 1) for key, each in middle.items()},
        scoop=round(median(scoops)),
        brands=len(makers),
        labels=sum(len(p) for p in makers.values()),
        protein=[round(protein[len(protein) // 10]), round(protein[-1 - len(protein) // 10])],
    ))
output = Path(__file__).parent.parent / "apps/mobile/src/features/catalogue/powders.json"
output.write_text(json.dumps(dict(release=release, powders=result), indent=2) + "\n")
