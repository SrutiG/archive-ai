# Outfit test bench

Tests how outfits are made, without a deploy or the live database.

1. **Code checks**: is something plainly wrong, such as no coat in freezing weather? Run them before you merge a change to the stylist's prompt.
2. **The graders**: would the person be happy with it? An AI model answers three questions apart, because a person may like an outfit that is not what they asked for:
   - *Wrong for anyone*: it cannot be worn like that, does not suit the weather, or looks like a mistake.
   - *Not their style*: fine on someone else, but against this person's rules, likes and dislikes. Only this question sees anything about the person.
   - *Off the brief*: not as bold, dressy or practical as the request asks.

Both need a copy of a real wardrobe, which is loaded into a database in memory. Run `snapshot.sql` and save the answer as `snapshot.json` in a folder **outside this repository**. It holds someone's wardrobe and notes, and the repository is public. Set `OPENAI_API_KEY`, and run the commands in `backend/`.

## Regression test

```bash
npm run outfit-regression -- <folder>
```

It makes outfits for each of the requests in `testRequests.ts` twice, and counts how often each problem in `checks.ts` turns up. It takes about 2 minutes and 11 cents. It fails, with exit code 1, when:

- a problem that the app's own code rules out turns up even once, or
- another problem turns up clearly more often than in `<folder>/baseline.json`. "Clearly" means that luck alone would do that in under 1 of 100 runs. From 0 failures in 150 outfits, that takes about 7.

Passing means that nothing got clearly worse, not that every outfit is good. The report in `<folder>/runs/` lists every outfit with its problems, so read it too.

After you merge a change that you are happy with, or change a check, a request or the snapshot, save a new baseline by adding `--save-baseline`.

When a new kind of bad outfit turns up, add a check for it if code can tell, and a request that brings it out.

## The graders

Add `--grade` to have the outfits graded too, with reasons. That is about another 17 cents, for one of the two sets for each request. Each question counts as one more problem in the comparison with the baseline, so save a graded baseline first.

The graders are only worth as much as their agreement with the person. Measure that (about 25 cents) after you change their instructions or model, or when there are many new judgments:

```bash
npm run check-outfit-grader -- <folder>
```

The question about the person learns from likes and dislikes in the app, with the reasons. Each judgment is graded without showing it any judgment for the same request.

A dislike in the app does not say which of the three it is about, so agreement on each question needs judgments from outside it. Put them in `<folder>/judgments.json`, as a list of `{ prompt, itemIds, worn, verdict: "pass" or "fail", problems, reason }`. `verdict` is whether they would wear it, and `problems` lists any of `"anyone"`, `"person"` and `"brief"`. Grade the outfits before the person answers, and show them the grades only afterwards.

Agreement so far is with one person, on 20 outfits, and those 20 were used to improve the instructions, so expect less on new ones:

| | Agrees | Catches |
| --- | --- | --- |
| Wrong for anyone | 18 of 20 | 3 of 4 |
| Not their style | 13 of 16 | 1 of 2 |
| Off the brief | 13 of 16 | 1 of 2 |

Look at what they catch, because passing everything would agree about as often. So use the graders to find outfits worth a look and to compare two versions over many outfits, not to decide about one. A stronger model did not do clearly better, at eight times the price.

They use the same model as the stylist, so do not let them judge a stronger model against that one.

## Adding a strategy

1. Write a class in `services/outfitGenerators/` that extends `OutfitGenerator`. It only suggests outfits: the base class checks them. If only the model differs, reuse `StylistGenerator`.
2. Add the strategy to `OutfitStrategy`, and its generator to `OUTFIT_GENERATORS`.
3. Compare it with the baseline: `npm run outfit-regression -- <folder> <strategy> --grade`.
4. To let the user judge it, add the strategy to `COMPARED` in `services/outfitComparison.ts`.
5. When it wins, point `appGenerator` in `services/outfitGenerators/index.ts` at it, and delete the one that lost.
