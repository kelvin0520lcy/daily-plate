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
        Prepared dishes come from USDA survey foods, FNDDS 2021-2023 (CC0), or
        from typical recipes of USDA ingredients. Stalls differ, so treat them
        as estimates.
      </Text>
      <Text style={s.note}>
        Protein powders are the middle of what brands print on their labels,
        from USDA FoodData Central branded foods, October 2026 (CC0). Brands
        differ, so scan your own tub when you can.
      </Text>
      <Text style={s.note}>
        The weight of a roti canai comes from Haron et al. (2022),
        ncbi.nlm.nih.gov/pmc/articles/PMC9739403. Licensed under CC BY 4.0.
      </Text>
      <Text style={s.note}>
        Malaysian serving estimates from MyFCD 1997, entries 213023, 221013 and
        222016. Check sides and sauces separately.
      </Text>
      <Text style={s.note}>
        SG study estimates adapted from Yeo et al. (2021),
        doi.org/10.3390/foods10071659. Scaled to edible grams and converted to
        kcal. Licensed under CC BY 4.0, creativecommons.org/licenses/by/4.0/
      </Text>
    </Disclosure>
  );
}
