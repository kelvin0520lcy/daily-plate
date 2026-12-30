# Recognition model and prompt (30 December 2026)

**Decision.** Move photo scans from GPT-5.4 mini to GPT-6.1 Terra with low reasoning, and rewrite the plate prompt. Deployed to the testing service on 30 December 2026. Two signed-in scans from the app ran on it the same day, which confirms the connection but not accuracy on those meals.

## Why

Both versions scanned the same 115 published photos, none of which were used for tuning. See the [photo benchmark](../../eval/README.md#photo-benchmark) for sources and limits.

| Held-back photos | Before | After |
| --- | ---: | ---: |
| Dish named correctly | 44 of 79 | 67 of 79 |
| Wrong dish | 14 of 79 | 7 of 79 |
| Weight error, Indonesian dishes | 46 g | 38 g |
| Weight error, cafeteria plates | 65 g | 58 g |
| Calorie error, cafeteria plates | 95 kcal | 81 kcal |
| Average calorie bias | 51 kcal low | 6 kcal low |
| Protein error, cafeteria plates | 9.8 g | 8.1 g |
| Median scan time | 2 to 3 s | 4 to 7 s |
| Cost per scan | $0.0025 | $0.0040 |

Errors are the average distance from the measured value. Naming improved the most. Weight and calories improved less, and a single photo can still be far off: only 43 of 89 weighed photos landed within 20%, up from 35. Keep the confirmation step.

On the tuning photos, GPT-6 Luna cost a tenth as much but named fewer dishes and sometimes returned nothing. GPT-6.2 Sol cost more than twice as much for about the same accuracy as Terra. Most of the gain comes from the model. The prompt mainly improved weights and Malaysian dish names. Averaging two Terra answers did not help either.

## What changed in the prompt

- The model writes down a size cue and a food volume before the weight.
- It considers Malaysian, Singaporean and Indonesian dishes first, names the likeliest one, and puts the runner-up in the alternative field.
- Weighed local servings act as a plausibility check.
- Dressing and cooking oil are counted as part of the food that carries them.

The size cue, volume and observation stay on the server. The phone receives the same fields as before, so older builds keep working.

## Cost

At $1 per million input tokens and $5 per million output, a scan averages $0.0040.

| Scans a day | Monthly cost |
| ---: | ---: |
| 5 | $0.60 |
| 10 | $1.20 |
| 30, the default account limit | $3.65 |

The ledger stops all scans at $5 a month, so the $10 budget cannot be passed through the app. Benchmark runs use a separate key and are not in the ledger. The benchmark for this decision cost about $4.

OpenAI does not publish dated versions of this model, so it can change without notice. Re-run the benchmark if results drift.

## Rollout

The ledger only accepts the model and reservation it is configured with. Scans show the offline fallback between the two steps, so run them together.

1. Deploy the function: `supabase functions deploy scan --project-ref "$TEST_PROJECT_REF"`
2. Update the policy. The reservation is 8,192 input tokens and 3,000 output tokens at full price.

```sql
update plate_private.scan_policy
set model = 'gpt-6.1-terra', bound = 23192
where singleton;
```

To roll back, redeploy the previous function and restore `gpt-5.4-mini-2026-03-17` with a bound of `11544`.
