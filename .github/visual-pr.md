# Feature pull requests

Start each new feature from an up-to-date main with a clean working tree.
Resume its existing branch and PR for follow-up work.

```sh
git fetch origin main
git switch --no-track -c feature/<slug> origin/main
```

## Local setup

Use Node 22, Chrome and GitHub CLI with `gh pr create --attach` (2.99+).
Run `npm ci` and `npx playwright-cli install --skills=agents`.
Install the [Caveman skill](https://github.com/JuliusBrussee/caveman/tree/95227c7c981aa64e97c2398cb3d704e2612fe4b7/skills/caveman)
by copying its SKILL.md and the repository LICENSE to `.agents/skills/caveman/`.
Keep both skills local.

## Visual evidence

Inspect the full diff against origin/main. Record changes visitors can see,
including text, responsive layouts, loading states, interactions and animation.
Skip recordings for invisible changes. Run `node .github/scripts/check-site.mjs` either way.

Serve only site/ on loopback, for example with
`python -m http.server 8000 --bind 127.0.0.1 --directory site`.
In another terminal, capture the affected states. Use both languages and narrow
and wide screens. Check keyboard access and reduced motion separately.

```sh
npm run capture -- http://127.0.0.1:8000/ua/?lang=uk 390x844
npm run capture -- http://127.0.0.1:8000/?lang=en 1440x900 .scratch/work.js
```

The optional last argument is a trusted local Playwright CLI run-code file.
Adapt it to the feature and wait for its final state. Example for .scratch/work.js

```js
async page => {
  await page.locator('a.contact-action[href="#work"]').click();
  await page.waitForFunction(() =>
    Math.abs(document.querySelector('#work').getBoundingClientRect().top) < 160);
}
```

Use plain URLs to include the intro. For comparisons, repeat on the base
revision in a separate checkout with matching viewport and actions.
Inspect the printed PNG and MP4 files. Discard failures, private data and
unrelated footage. Keep captures out of Git and site/.

## Handoff

After review, push the feature branch. Write the PR body with Caveman's
brevity rules for this draft only. Use clear sentences. Cover the change,
reason, before and after, tests, gaps and rollback risk.

```sh
git push -u origin HEAD
gh pr create --base main --head feature/<slug> --title "<title>" --body-file .scratch/pr.md --attach "<png>" --attach "<mp4>"
```

Repeat --attach for each selected file. Omit both flags for invisible changes.
Use gh pr edit for an existing PR. Verify the uploaded links in the PR body
and check CI. Report failed uploads explicitly. In the final reply link the
PR, embed the local screenshots and show or link the videos with captions.
Leave merging and deployment to the owner.
