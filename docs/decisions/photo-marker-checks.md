# Check image markers locally

Build 21 uses the existing pinned jpeg-js 0.4.4 as a mobile runtime dependency. It decodes only the 224 px JPEG thumbnail generated in the capture pipeline, with size, resolution and memory bounds. The platform adapter returns pixels. Pure capture logic handles placement. Pixels, corrections and coordinates have no new persistence or network path.

The check is a conservative visual heuristic. White rice and selected greens can move to a matching patch within 12% of the crop width. A tomato prediction that lacks red evidence remains unplaced. Do not infer identity from colour. Lighting, similar colours and mixed recipes can fool this check. Other foods still depend on approximate model coordinates. Failed decoding leaves checked items unplaced. Manual placement and meal confirmation work without pixel data.
