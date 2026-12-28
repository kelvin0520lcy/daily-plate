# Check image markers locally

Build 21 uses the existing pinned jpeg-js 0.4.4 as a mobile runtime dependency. It decodes only the 224 px JPEG thumbnail generated in the capture pipeline, with size, resolution and memory bounds. The platform adapter returns pixels. Pure capture logic handles placement. Pixels, corrections and coordinates have no new persistence or network path.

The check is a conservative visual heuristic. White rice and selected greens can move to a matching patch within 12% of the crop width. A tomato prediction that lacks red evidence remains unplaced. Do not infer identity from colour. Lighting, similar colours and mixed recipes can fool this check. Other foods still depend on approximate model coordinates. Failed decoding leaves checked items unplaced. Manual placement and meal confirmation work without pixel data.

## Build 22 update

The label is independent of the location. Close predictions and uncertain identities retain valid coordinates. An uncertain name carries a question mark. The local check now also covers common sandwich fillings, garnishes, sauces, eggs, cooked meats and noodles. The search radius is 12% of the crop width for most cues, 6% for tomatoes and 22% for lime wedges. Most cues retain the model point if there is no stronger local match. Stricter checks can withhold the dot. These colour rules depend on lighting and similar foods can be confused. They are only used during review and never change the portion or nutrition.
