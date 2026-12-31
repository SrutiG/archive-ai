# Working on this codebase

Rules for AI coding tools, and for people. This is a wardrobe app: an Express and TypeScript API in `backend/`, and a React app in `frontend/`. Setup is in [README.md](README.md).

**Every merge to `master` deploys to the live app once CI passes.** Keep each pull request small enough to review in one sitting, and make it either move code or change behavior. If moving code uncovers a bug, say so in the description.

## Commands

Run these in `backend/` or `frontend/`. All must pass before you open a pull request.

```bash
npm run build
npm run lint
npm test
```

`npm run lint` blocks what a tool can see: `any`, unused code, nested ternaries, vague names, and functions or files that are too long or complex. The rules are in `eslint.rules.mjs`. Older problems are listed in each folder's `eslint-suppressions.json`. Fix new ones instead of adding to that list, and run `npm run lint -- --prune-suppressions` after you fix an old one.

`npm run test:browser` in `frontend/` clicks through the built app. Run it if you change sign-in, the wardrobe or outfits.

Backend tests use an in-memory PostgreSQL (PGlite) unless `DATABASE_URL` is set. CI runs them on PGlite and on a PostgreSQL server, so run both if you change a query. Only ever point `DATABASE_URL` at a throwaway database.

## Where backend code goes

| Folder | Holds | Must not |
| --- | --- | --- |
| `routes/` | One file per resource. Reads the request, calls a service, sends the answer. | Contain rules, SQL or prompts |
| `services/` | What the app does: rules, and the order things happen in. | Use `req` or `res` |
| `database/` | All SQL, one file per kind of data. Tables are listed in `schema.ts`, and adding a column there is the whole migration. | Contain rules about who may do what |
| `domain/` | Types and small pure functions about clothes and outfits. | Import from any other folder, or do I/O |
| `http/` | Express helpers: error handling, uploads, request log. | Know about wardrobes |
| `shared/` | Small helpers that both routes and services need. | Become a drawer for leftovers |
| `auth/`, `security/` | Sign-in, rate limits, blocked URLs. | |

`index.ts` starts the server. `app.ts` lists the routes.

- **Adding a route:** wrap it in `handle('What to tell the user if it fails', ...)`. Put new routers in `SIGNED_IN_ROUTES` in `app.ts`, so that they need a login and are covered by `security.test.ts`.
- **Refusing a request:** throw `RequestError(status, message)`. Do not build error responses by hand.
- **Paid calls** (AI, web search) need a rate limiter from `security/rateLimits.ts`. Model names live only in `aiConfig.ts`.
- **Other people's data:** check that a record belongs to the signed-in user before you return, change or delete it.

These files at the top of `backend/src` predate this layout and are being split up: `llmService.ts`, `outfitFeedback.ts`. Do not add to them. Put new code in the folders above.

## Frontend

- Use the components in `src/design-system` before you write a new button, heading or divider. Its [README](frontend/src/design-system/README.md) has the rules for how things look. New windows use `DialogWindow`.
- Call the API through `src/utils/api.ts`, which adds the login.
- Pages arrange components. Move data loading into a hook, and a section with its own state into its own component.

## SOLID, as it applies here

- **One reason to change.** If you need "and" to describe a function or file, split it. Look twice at a function over 50 lines or a file over 300.
- **Extend without editing.** Add a case to a table or a new class, not another branch to a long `if`. Product search providers and outfit generators are the examples.
- **Keep implementations interchangeable.** Every product search provider must behave the same, and callers never check which one they have.
- **Ask only for what you use.** Pass the two values a function needs, not the whole user record. Use an options object past three arguments.
- **Depend on interfaces at the edges.** Code that uses AI, storage, the database or a shop goes through our own module, never straight to the vendor's library.

Do not add a layer, interface or option until something uses it. Two similar lines are better than the wrong abstraction. A third copy means it is time to share.

## Write it like a person would

- **Names carry the meaning.** Use words from the app (outfit, wardrobe, quick entry), not `data`, `result`, `helper` or `processItems`.
- **One word for one idea.** Before you name something, search for what the code already calls it. Do not mix words, such as version, name and strategy for the same thing. If a better word comes along, rename every use in the same pull request, comments and tests included.
- **Comments say why, not what.** Delete `// Get the user` above `getUser()`. Keep the ones about a trap, a limit or a decision.
- **No emoji, banners or progress stories** in code, logs or errors.
- **Handle the failures that can happen.** No `try/catch` that only logs and rethrows, no checks for what the types already rule out, no fallback that hides a failure from the user.
- **No `any`** in new code. Use `unknown` and check it at the edge.
- **Return early** instead of nesting. No nested ternaries, and no chains of `...(x ? { x } : {})`.
- **Delete dead code**, unused options and commented-out blocks. Git remembers them.
- **Match the file you are in**, and leave unrelated lines alone.

## Logs

- On the server, log through `shared/log.ts`, never `console`, which lint blocks. Scripts run by hand may use `console`.
- Use `log.error` when someone did not get what they asked for, and `log.warn` when the app carried on without it. Errors also go to Sentry.
- In the frontend, use `reportFailure` from `utils/errorReports.ts` for a failure that the user notices, and `console.warn` otherwise. Keep the message the same each time, and put nothing the user typed in it.
- Log a failure once, where it is handled, with the error object. `handle()` already does it for routes.
- Keep the message the same each time, and put what varies in the details, so that entries can be searched and counted.
- Do not log that a normal step started or finished. The request log has one line for each request.
- Never log request bodies, tokens, passwords, emails, body measurements or prompts.

## Before you open a pull request

Lint cannot judge a name. Read your whole diff once as a reviewer who has not seen the task, and fix:

- two words for one idea, or one word for two
- a name or comment that describes how the code used to work
- code, options or parameters that nothing uses
- the same few lines in a third place

## Tests

- Test what the user or caller sees, not private functions. `routes.test.ts` shows the style.
- Before you restructure code with no tests, write tests that pass on the old code, and keep them unchanged.
- Fix the code, not the test. Never skip a test to get a pass.
- No real API calls. Queue AI answers with `fakeOpenAI.ts`.
- Before you change what the stylist is told or how outfits are chosen, follow "Before you merge a change to outfits" in `backend/src/scripts/outfitBench/README.md`: compare with `master`, and let the person grade ten outfits. It is done by hand, because it makes real calls.
