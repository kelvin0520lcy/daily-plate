"""Rebuild the prepared dishes in the offline food search.

Whole dishes come from USDA's survey foods (FNDDS 2021-2023). Local dishes the
survey does not cover are recipes made of USDA SR Legacy ingredients. Both are
listed in tools/dishes.txt.

    python3 tools/dishes.py FoodData_Central_survey_food_json_2024-10-31.zip \
        FoodData_Central_sr_legacy_food_csv_2018-04.zip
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

digests = [
    "dfb06ae7ddc397ccd570b91c14b75438ab2ba39f64f22d321f61d4a52a77f3eb",
    "b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0",
]
for path, digest in zip(sys.argv[1:], digests, strict=True):
    if hashlib.sha256(Path(path).read_bytes()).hexdigest() != digest:
        raise ValueError("Unreviewed USDA archive " + path)
survey, legacy = (zipfile.ZipFile(path) for path in sys.argv[1:])

nutrients = ["energy", "protein", "fat", "carbs", "fibre", "sodium", "saturatedFat", "sugar"]
survey_numbers = dict(zip(["208", "203", "204", "205", "291", "307", "606", "269"], nutrients))
legacy_ids = dict(zip(["1008", "1003", "1004", "1005", "1079", "1093", "1258", "2000"], nutrients))

# SR Legacy has no palm sugar, dried shrimp or belacan. Brown sugar, prawns and
# salt stand in for them.
ingredients = {
    "anchovies": 174183, "aubergine": 169229, "barley": 170285, "battered fish": 169846,
    "bean sprouts": 169137, "beef stock": 172883, "braised beef": 170215,
    "braised pork ribs": 167854, "bread crumbs": 174924, "bread roll": 172795,
    "buckwheat noodles": 168907, "butter": 173410, "cabbage": 169976, "carrot": 170394,
    "chicken breast": 171477, "chicken stock": 172884, "chicken thigh": 172388,
    "chicken thigh with skin": 173625, "chilli": 170106, "coconut milk": 170172,
    "condensed milk": 171275, "cornstarch": 169698, "crab stick": 174203, "cucumber": 168409,
    "curry powder": 170924, "eel": 174194, "egg": 171287, "egg noodles": 169732,
    "egg yolk": 172184, "evaporated milk": 171276, "fatty beef": 168671, "firm tofu": 172476,
    "fish paste": 173702, "fish roe": 175132, "fish sauce": 174531, "fish stock": 172885,
    "flour": 168894, "fresh coconut": 170169, "fried chicken thigh": 173624,
    "fried pork loin": 167892, "fried tofu": 172451, "fries": 170698, "garlic": 169230,
    "ghee": 171314, "ginger": 169231, "glutinous rice": 169711, "green beans": 169141,
    "grilled mackerel": 175120, "hoisin sauce": 172886, "honey": 169640, "instant noodles": 171177,
    "jam": 169641, "jicama": 170074, "ketchup": 168556, "kidney beans": 175194, "lard": 171401,
    "lettuce": 168431, "lotus seed": 170149, "mackerel": 171994, "malt powder": 174866,
    "mango": 169910, "margarine": 172346, "mayonnaise": 171009, "milk": 171265,
    "minced beef": 171794, "minced chicken": 171117, "minced pork": 167903, "miso": 172442,
    "mushrooms": 169252, "napa cabbage": 168572, "nori": 168458, "octopus": 174249, "oil": 171411,
    "okra": 169261, "onion": 170000, "oyster sauce": 174529, "oysters": 174250, "pak choi": 170391,
    "palm oil": 171015, "palm sugar": 168833, "paratha": 174076, "peanut sauce": 171575,
    "peanuts": 173806, "peas": 170420, "pie crust": 167930, "pineapple": 169124,
    "pork belly": 167812, "potato": 170438, "prawns": 175180, "preserved radish": 168453,
    "radish": 168452, "raw salmon": 175167, "raw tuna": 175159, "rice": 168878,
    "rice flour": 169714, "rice noodles": 168914, "roast pork shoulder": 167844, "salmon": 175168,
    "salt": 173468, "sesame": 170150, "sesame oil": 171016, "shiitake": 168437,
    "silken tofu": 172449, "snapper": 173699, "soy sauce": 174278, "spinach": 168463,
    "spring onion": 170005, "sugar": 169655, "sweet potato": 168484, "sweet red beans": 173729,
    "sweetcorn": 169999, "tamarind": 167763, "toasted coconut": 170579, "tomato": 170457,
    "tuna in water": 173709, "urad dal": 174259, "wakame": 170496, "water": 173647,
    "water spinach": 169302, "wheat noodles": 168909, "wonton skin": 172802,
    "worcestershire sauce": 171610, "yogurt": 171284,
}

foods = {}
descriptions = {}
for food in json.loads(survey.read("surveyDownload.json"))["SurveyFoods"]:
    descriptions[food["foodCode"]] = food["description"]
    foods[food["foodCode"]] = {
        survey_numbers[n["nutrient"]["number"]]: n["amount"]
        for n in food["foodNutrients"]
        if n["nutrient"]["number"] in survey_numbers and "amount" in n
    }

wanted = {str(number) for number in ingredients.values()}
parts = defaultdict(dict)
table = legacy.open("FoodData_Central_sr_legacy_food_csv_2018-04/food_nutrient.csv")
for row in csv.DictReader(io.TextIOWrapper(table, encoding="utf-8")):
    if row["fdc_id"] in wanted and row["nutrient_id"] in legacy_ids and row["amount"]:
        parts[row["fdc_id"]][legacy_ids[row["nutrient_id"]]] = float(row["amount"])


def tidy(values):
    """Round to what the sources can support: whole kcal and mg, a tenth of a gram."""
    return {
        key: round(values[key]) if key in ("energy", "sodium") else round(values[key], 1)
        for key in nutrients
        if key in values
    }


def cook(name, line, grams):
    mix = [re.fullmatch(r"(.+) ([\d.]+)", part.strip()).groups() for part in line.split(",")]
    mix = [(food, float(amount)) for food, amount in mix]
    total = sum(amount for _, amount in mix)
    if abs(total - grams) > 0.5:
        raise ValueError(f"{name} adds up to {total:g} g, not {grams:g} g")
    values = {}
    for key in nutrients:
        known = [(parts[str(ingredients[food])].get(key), amount, food) for food, amount in mix]
        # A nutrient is left out when it is missing from anything but a pinch.
        if sum(amount for value, amount, _ in known if value is None) <= total * 0.02:
            values[key] = sum((value or 0) * amount for value, amount, _ in known) / total
    main = [food for food, amount in sorted(mix, key=lambda part: -part[1]) if food != "water"]
    return values, main[:4]


dishes = []
lines = [
    line
    for line in Path(__file__).with_suffix(".txt").read_text(encoding="utf-8").splitlines()
    if line.strip() and not line.startswith("#")
]
for i, line in enumerate(lines):
    if "|" not in line:
        continue
    first, *rest = (part.strip() for part in line.split("|"))
    if first.startswith("="):
        name, (words, unit, grams) = first[1:].strip(), rest
        values, main = cook(name, lines[i + 1], float(grams))
    else:
        name, words, unit, grams = rest
        values, main = foods[first], None
    if "energy" not in values or "sodium" not in values:
        raise ValueError("Incomplete record for " + name)
    dish = dict(name=name, words=words.lower(), unit=unit, grams=int(grams), values=tidy(values))
    # The survey's own name shows how close the match is.
    dishes.append(dish | (dict(madeOf=main) if main else dict(survey=descriptions[first])))
if len({dish["name"].lower() for dish in dishes}) != len(dishes):
    raise ValueError("Two dishes share a name")
Path("apps/mobile/src/features/catalogue/dishes.json").write_text(
    json.dumps(dishes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
