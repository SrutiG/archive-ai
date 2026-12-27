# Outfit test bench

Tries versions of the outfit generator on requests a user made before, without a deploy or the live database.

1. Run `snapshot.sql` and save the answer as `snapshot.json` in a folder **outside this repository**. It holds someone's wardrobe and notes, and the repository is public.
2. Set `OPENAI_API_KEY`, then run this in `backend/`:

```bash
npm run outfit-bench -- <folder> original stylist
```

The report goes in `<folder>/runs/`. The first version is the one the others are compared with. On 15 requests, making the outfits costs about 2 cents a version, and grading them about 4 cents.

## Adding a version

Add its name to `GeneratorVersion` and its function to `OUTFIT_VERSIONS` in `services/outfitVersions.ts`. The comparison page can then use it too. Keep the old one until the new one has won.

## How far to trust the grades

The grader is an AI model that predicts what the user would like. Before relying on it, measure it against what they have already said (about 6 cents):

```bash
npm run outfit-bench:check-grader -- <folder>
```

It is good at spotting bad outfits, and weaker at choosing between two good ones. It reads the same notes as the generator, so it may favor versions that follow those notes closely. It is also the model that the generator uses, so do not let it judge a different model against that one. Use it to drop weak versions, and let the user choose between the finalists on the comparison page.
