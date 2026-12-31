# Outfit test bench

Tests how outfits are made, without a deploy or the live database.

1. **Code checks**: is something plainly wrong, such as no coat in freezing weather? Run them before you merge a change to the stylist's prompt.
2. **The grader**: what would the person say about it? An AI model reads what they said about the most similar outfits and predicts their note, with the chance of each complaint:
   - *Clash*: the pieces, and above all the shoes, do not go together.
   - *Impossible*: these very pieces cannot be worn like that, or it would not show.
   - *Tame*: it is not as bold as they asked, or they have seen it before.
   - *Wrong plan*: it does not suit the plan.

The weather is left to the code checks. The grader also guesses whether an outfit excites the person, which matters more than whether they would wear it. That guess is still weak, so ask the person.

Both need a copy of a real wardrobe, which is loaded into a database in memory. Run `snapshot.sql` and save the answer as `snapshot.json` in a folder **outside this repository**. It holds someone's wardrobe and notes, and the repository is public. Set `OPENAI_API_KEY`, and run the commands in `backend/`.

## Before you merge a change to outfits

This covers every change to the stylist's prompt, the ideas for how to wear things, the rules for the weather or what the stylist is told. Make one such change at a time, or nobody can tell which one made outfits worse.

1. Run the regression test on `master` and on your branch, with the same snapshot. It covers every boldness, the weather from -5 to 110°F, plans, comfort and picked pieces. Compare the counts for each boldness too: a change for Surprise can spoil Safe.
2. Do the same with a basic wardrobe of plain pieces, because the app is not only for people with unusual clothes. It keeps its own baseline, because a small wardrobe fails some checks for what it lacks, such as a warm coat.
3. Read the outfits. The checks only know mistakes that were made before.
4. Have the AI grade ten new outfits from the branch and ten from `master`, and save the grades. Then the person grades the same outfits, mixed, without knowing which version or grade they have.
5. Merge when the person likes the branch at least as well. Write in the pull request what they turned down and how often the AI agreed with them.

## Regression test

```bash
npm run outfit-regression -- <folder>
```

It makes outfits for each of the requests in `testRequests.ts` twice, and counts how often each problem in `checks.ts` turns up, and how many outfits have one for each boldness. It takes about 2 minutes and 11 cents. It fails, with exit code 1, when:

- a problem that the app's own code rules out turns up even once, or
- another problem turns up clearly more often than in `<folder>/baseline.json`. "Clearly" means that luck alone would do that in under 1 of 100 runs. From 0 failures in 150 outfits, that takes about 7.

Passing means that nothing got clearly worse, not that every outfit is good. The report in `<folder>/runs/` lists every outfit with its problems, so read it too.

After you merge a change that you are happy with, or change a check, a request or the snapshot, save a new baseline by adding `--save-baseline`.

Some checks are for rules that the app does not follow yet, such as no long sleeves from 85°F. They fail now and then until it does.

A style rule that is only a sentence cannot be checked, so write it out in `<folder>/personal-checks.json`, as a list of `{ rule, asked, pieces, unlessWith }`. An outfit breaks it with a piece from every group of ids in `pieces`, unless it also has one from `unlessWith`. `asked` limits it to requests that mention that word. For example, `{ "rule": "No boots for a picnic", "asked": "picnic", "pieces": [["<id>", "<id>"]] }`.

When a new kind of bad outfit turns up, add a check for it if code can tell, and a request that brings it out.

## The grader

Add `--grade` to have the outfits graded too, with reasons. That is about another 10 cents, for one of the two sets for each request. Each complaint counts as one more problem in the comparison with the baseline, so save a graded baseline first.

The grader is only worth as much as its agreement with the person. Measure that (about 10 cents for 100 outfits) after you change its instructions or model, or when there are many new judgments:

```bash
npm run check-outfit-grader -- <folder>
```

It learns from likes and dislikes in the app, with the reasons. Each judgment is graded without showing it any judgment for the same request.

A dislike in the app does not say what was wrong, so agreement needs judgments from outside it. Put them in `<folder>/judgments.json`, as a list of `{ prompt, itemIds, worn, tips, verdict: "pass" or "fail", excitement: "excited" or "fine", complaints, reason }`. `verdict` is whether they would wear it, and `complaints` lists any of `"clash"`, `"impossible"`, `"tame"` and `"wrongPlan"`. Leave out what they were not asked. The grader learns most from `reason`, so keep their own words. Grade the outfits before the person answers, and show them the grades only afterwards.

Agreement so far is with one person. Of the 202 outfits they graded, 142 were used to choose the instructions and from which chance a complaint counts. These are the other 60, a random share of each round that was only looked at once, at the end. The grader before this one answered six questions with pass or fail, on the same outfits:

| | Caught | False alarms | Caught before | False alarms before |
| --- | --- | --- | --- | --- |
| Clash | 6 of 12 | 10 of 48 | 4 of 12 | 6 of 48 |
| Impossible | 7 of 12 | 2 of 48 | 5 of 12 | 4 of 48 |
| Tame | 7 of 9 | 10 of 51 | 4 of 9 | 12 of 51 |
| Wrong plan | 0 of 1 | 3 of 59 | 0 of 1 | 2 of 59 |
| Any of these | 25 of 32 | 12 of 28 | 19 of 32 | 9 of 28 |

- The complaints were read from the person's notes, by an AI. Some false alarms are right, and the person had only not mentioned it.
- Some notes had already gone into the details of the pieces. With the details from before, the counts are nearly the same: 24 of 32 and 11 of 28.
- It guesses which of two outfits, one exciting and one only fine, is the exciting one 6 times in 10. Guessing blindly gets 5. On the 142 it was 8 in 10, so it was too good to be true there.
- It misses clashes that nobody has mentioned before. Its best clue is an earlier note about the same shoes and pants.
- Three changes did not help: all judgments instead of the 40 closest, a boldness score for each piece, and a list of what the person said about each pair of shoes and pants.

So use it to find outfits worth a look and to compare two versions over many outfits, not to decide about one. When you change it, set outfits aside again, because these 60 are now known.

It uses the same model as the stylist, so do not let it judge a stronger model against that one.

## Adding a strategy

1. Write a class in `services/outfitGenerators/` that extends `OutfitGenerator`. It only suggests outfits: the base class checks them. If only the model differs, reuse `StylistGenerator`.
2. Add the strategy to `OutfitStrategy`, and its generator to `OUTFIT_GENERATORS`.
3. Compare it with the baseline: `npm run outfit-regression -- <folder> <strategy> --grade`.
4. To let the user judge it, add the strategy to `COMPARED` in `services/outfitComparison.ts`.
5. When it wins, point `appGenerator` in `services/outfitGenerators/index.ts` at it, and delete the one that lost.
