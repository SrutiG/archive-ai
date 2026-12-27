# Outfit test bench

Tries outfit strategies on requests a user made before, without a deploy or the live database.

1. Run `snapshot.sql` and save the answer as `snapshot.json` in a folder **outside this repository**. It holds someone's wardrobe and notes, and the repository is public.
2. Set `OPENAI_API_KEY`, then run this in `backend/`:

```bash
npm run outfit-bench -- <folder> stylist
```

The report goes in `<folder>/runs/`. Give several strategies to compare them with the first one. On 15 requests, making the outfits costs about 2 cents a strategy, grading them about 8 cents, and judging each extra strategy side by side with the first another 8 cents.

## Adding a strategy

1. Write a class in `services/outfitGenerators/` that extends `OutfitGenerator`. It only suggests outfits: the base class checks them. If only the model differs, reuse `StylistGenerator`.
2. Add the strategy to `OutfitStrategy`, and its generator to `OUTFIT_GENERATORS`. The bench can now run it.
3. To let the user judge it, add the strategy to `COMPARED` in `services/outfitComparison.ts`.
4. When it wins, point `appGenerator` in `services/outfitGenerators/index.ts` at it, and delete the one that lost.

## How far to trust the grades

The grader is an AI model that predicts what the user would like. Before relying on it, measure it against what they have already said (about 10 cents). This never shows the grader an answer about the outfit it is grading:

```bash
npm run outfit-bench:check-grader -- <folder>
```

On 32 choices, it agreed with 24 when it saw both outfits side by side. When it graded them one at a time, it agreed with 19 to 24, and the answer changed between runs. So the report compares strategies side by side. The average grade in its table is only a rough guide.

It is good at spotting bad outfits, and weaker at choosing between two good ones. It reads the same notes as the generator, so it may favor strategies that follow those notes closely. It is also the model that the generator uses, so do not let it judge a different model against that one. Use it to drop weak strategies, and let the user choose between the finalists on the comparison page.
