# Outfit test bench

Tests how outfits are made, without a deploy or the live database.

1. **Code checks**: is something plainly wrong, such as no coat in freezing weather? Run them before you merge a change to the stylist's prompt.
2. **The grader**: would the person find something wrong with it? An AI model stands in for them and answers six questions apart, because an outfit can fail one and pass the rest:
   - *Pieces*: do they go together, on anyone?
   - *Style*: is it this person's taste, going by their rules and what they said about other outfits?
   - *Plan*: does it suit the place, the plan and how dressy it is?
   - *Tips*: do the styling tips match the outfit?
   - *Possible*: can these very pieces be worn like that?
   - *Boldness*: is it as bold as the request asks?

The weather is left to the code checks. Nothing here measures whether an outfit excites the person, which matters more than whether they would wear it. The model could not tell that from the text of an outfit, so ask the person.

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

Add `--grade` to have the outfits graded too, with reasons. That is about another 30 cents, for one of the two sets for each request. Each question counts as one more problem in the comparison with the baseline, so save a graded baseline first.

The grader is only worth as much as its agreement with the person. Measure that (about 30 cents) after you change its instructions or model, or when there are many new judgments:

```bash
npm run check-outfit-grader -- <folder>
```

It learns from likes and dislikes in the app, with the reasons. Each judgment is graded without showing it any judgment for the same request.

A dislike in the app does not say what was wrong, so agreement needs judgments from outside it. Put them in `<folder>/judgments.json`, as a list of `{ prompt, itemIds, worn, tips, verdict: "pass" or "fail", problems, reason }`. `verdict` is whether they would wear it, and `problems` lists any of `"pieces"`, `"style"`, `"plan"`, `"tips"`, `"possible"` and `"boldness"`. Grade the outfits before the person answers, and show them the grades only afterwards.

If the person rated how bold ideas are, put that in `<folder>/idea-ratings.json`, as a list of `{ name, how, boldness: 1 to 10, wouldNotWear, note }`.

Agreement so far is with one person, on 86 outfits. Each was graded without what they said about it, but some of their notes had already gone into the details of the pieces, so expect less on new outfits:

| | Agrees | Catches | False alarms |
| --- | --- | --- | --- |
| Pieces | 73 of 86 | 3 of 8 | 8 of 78 |
| Style | 78 of 86 | 1 of 5 | 4 of 81 |
| Plan | 77 of 86 | 0 of 2 | 7 of 84 |
| Tips | 76 of 86 | 3 of 3 | 10 of 83 |
| Possible | 75 of 86 | 5 of 6 | 10 of 80 |
| Boldness | 64 of 86 | 8 of 13 | 17 of 73 |
| Anything wrong | 49 of 86 | 23 of 34 | 26 of 52 |

On 30 later outfits, with nothing that the person said about those rounds, it did much worse: it failed 6 of the 13 with a problem and 8 of the 17 without one, which is no better than chance. The problems were read from the person's notes. It found 0 of 6 pairs of pieces that did not suit each other and 3 of 6 outfits that were not bold enough. Showing it a picture, or asking which style each piece comes from, did not help.

Look at what it catches, because passing everything would agree more often on most questions. Tips and what is possible are its strongest questions. Several of those false alarms are right, such as a tip about a collar that the shirt does not have: the person had only not mentioned it. So use the grader to find outfits worth a look and to compare two versions over many outfits, not to decide about one.

It uses the same model as the stylist, so do not let it judge a stronger model against that one.

## Adding a strategy

1. Write a class in `services/outfitGenerators/` that extends `OutfitGenerator`. It only suggests outfits: the base class checks them. If only the model differs, reuse `StylistGenerator`.
2. Add the strategy to `OutfitStrategy`, and its generator to `OUTFIT_GENERATORS`.
3. Compare it with the baseline: `npm run outfit-regression -- <folder> <strategy> --grade`.
4. To let the user judge it, add the strategy to `COMPARED` in `services/outfitComparison.ts`.
5. When it wins, point `appGenerator` in `services/outfitGenerators/index.ts` at it, and delete the one that lost.
