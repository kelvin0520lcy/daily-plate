import { Text } from "react-native";
import { Disclosure } from "../../ui/Disclosure";
import { styles as s } from "../../ui/controls";

// Attribution required by the food data licences.
export function FoodSources() {
  return (
    <Disclosure title="About Daily Plate">
      <Text style={s.note}>
        Food data from USDA FoodData Central, SR Legacy 2018 (CC0). Check the
        preparation and portion before confirming.
      </Text>
      <Text style={s.note}>
        Prepared dishes say where they come from. “Similar food from USDA” is
        the closest entry in USDA survey foods, FNDDS 2021-2023 (CC0). “Our
        recipe” is a typical recipe we made up from USDA ingredients. Stalls
        differ, so treat both as estimates.
      </Text>
      <Text style={s.note}>
        Protein powders are the middle of what brands print on their labels,
        from USDA FoodData Central branded foods, October 2026 (CC0). Brands
        differ, so scan your own tub when you can.
      </Text>
      <Text style={s.note}>
        The weight of a roti canai, and the sodium in fried chicken, satay and
        pisang goreng, come from Haron et al. (2022),
        ncbi.nlm.nih.gov/pmc/articles/PMC9739403. Licensed under CC BY 4.0.
      </Text>
      <Text style={s.note}>
        Malaysian food data from MyFCD 1997, entries 107003, 213023, 221013,
        222012 and 222016. Check sides and sauces separately.
      </Text>
      <Text style={s.note}>
        Singapore study dishes adapted from Yeo et al. (2021), which tested one
        sample of each, doi.org/10.3390/foods10071659. Scaled to edible grams
        and converted to kcal. Licensed under CC BY 4.0,
        creativecommons.org/licenses/by/4.0/
      </Text>
    </Disclosure>
  );
}
