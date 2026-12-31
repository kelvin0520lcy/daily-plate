# Oil, gravy and prices on the photo screen

## Oil and gravy

A photo cannot show how much oil went into a dish. After an estimate, one optional choice offers less, normal or extra. It starts on normal, uses no scan and only appears when a food on the plate carries oil or gravy.

- **Factors.** Less is 0.75 and extra is 1.3. Fried food changes in fat. Curry, rendang, lemak, sambal and other gravies change in fat and sodium. Calories follow at 9 kcal per gram of fat.
- **Where they come from.** The factors are rounded from two studies: fat in [UK takeaway dishes](https://doi.org/10.3390/ijerph22010121), with only four samples of each Chinese dish, and sodium at [Malaysian stalls](https://pmc.ncbi.nlm.nih.gov/articles/PMC9739403/), which varied by about 30% within a dish. Applying them to one food on a plate, or to a curry, is an assumption. The app calls it a rough adjustment.
- **Counted once.** Oil or gravy listed as its own ingredient changes in weight, and the foods it belongs to stay as they are. The choice is hidden after an automatic change from spoon amounts.
- **Left alone.** Packaged food, saved recipes, nuts, table sauces, and any food the person picked or added.
- **No adding up.** Every choice starts from the original values. A food whose values change loses its reference, because the numbers no longer come from it. A change that would put more than 100 g of nutrients in 100 g of food is skipped.

The code is in `features/capture/estimation/richness.ts`.

## Prices

The photo screen priced every meal in S$, so those meals never counted towards an RM budget.

- A new meal starts in the currency of the only budget, then of the last priced meal in the past two weeks, then RM in Malaysia and S$ elsewhere. It can be changed under Price. Meals already saved keep their currency.
- A food without its own price rule is priced as a meal, or as a snack when it is under 250 kcal. The amounts are guesses and are always marked as estimated.
- Progress shows a currency only when it has spending or a budget.
