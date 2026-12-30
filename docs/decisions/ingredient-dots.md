# Ingredient dots on the photo

30 December 2026

**Decision.** Ask the scan for ingredient positions again and show them as small numbered dots matched to the ingredient table. The service change was deployed to the testing project on 30 December 2026. A signed-in scan on the Android emulator the same day placed all 8 dots of a nasi lemak plate on the right food. That is one photo, not an accuracy figure.

## Why the old markers failed

GPT-5.4 mini gave poor positions. The app then moved some of them by looking for matching colours nearby, which could not tell brown anchovies from fried egg. Build 29 removed the markers for that reason.

We scanned 80 published photos with hand-drawn food outlines and checked whether each position sat on the food it named.

| Position request | On the right food |
| --- | ---: |
| GPT-5.4 mini, as in Build 28 | 199 of 239 (83%) |
| GPT-6.1 Terra, same request | 274 of 277 (99%) |
| GPT-6.1 Terra, shorter answer format | 266 of 276 (96%) |

Most of the ten remaining misses are correct dots on a food that the outline names differently, such as tomato salsa outlined as sauce. The outlines are mostly Western food. On 24 Malaysian plates with at least three foods, 135 dots were checked by eye. Two looked wrong: laksa broth on a herb, and anchovies on the peanuts beside them. Boiled eggs were right on every nasi lemak plate.

The model's confidence is about the name of a food, not its place. Dots for low-confidence foods were just as accurate, so they are shown too.

## Cost

Positions add about 80 output tokens. Shorter field names and scene notes save about as much. Over the 183 benchmark photos a scan cost $0.0039, against $0.0040 before. Plates with four or more foods cost about 4% more, or $0.0002. Dish names, weights and calories stayed within the spread between repeated runs. No second model call is made.

## Rules

- Show a dot only for a position the scan returned. Never guess one, and never move one by colour.
- A food without a position keeps its number and its row.
- Dragging a dot corrects it on the phone and costs nothing.
- Dots use the existing optional photo labels, so the diary format does not change.

## Rollout

The testing project got this as `scan` version 12. Version 13 only raised the time limit from 16.5 to 25 seconds, after a plate with many foods was cut off. The app has to wait longer than that. The spending policy stayed the same because the token limits did not change. Older builds do not ask for positions and get the same reply as before. The new build also works with the previous service at about 8% more per scan.
