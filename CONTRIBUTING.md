# Contributing

Thank you for helping. Small, focused changes are the easiest to review.

## Good first contributions

- **A new example system.** One JSON file in `skills/stackmarbles/examples/`, with one failure that teaches something.
- **A wrong or unclear explanation.** If an example does not match how the real system behaves, open an issue with a link to the documentation.
- **A better skill.** Tell us which question you asked, and where the agent went wrong.

For a new machine shape or a change in the simulation, please open an issue first.

## Set up

You need Node.js 18 or newer. The browser check also needs Google Chrome.

```bash
npm install
npm start          # http://127.0.0.1:5173/?system=kafka
```

## Before you open a pull request

```bash
npm run template   # after a change in the engine or index.html
npm run demo       # after a change in the engine or an example
npm test
npm run check
```

`npm test` fails when `template.html` or the demo pages are old, so commit the rebuilt files too.

## Rules for the engine

- Everything on screen is a function of time. Do not keep state from the last frame, and do not use `Math.random`.
- The skill folder works alone: no npm packages and no network.
- The caption, the report and the marbles must say the same thing.
- An example says in its `note` what it simplifies.

By contributing, you agree that your work is under the [MIT license](LICENSE), and you follow the [code of conduct](CODE_OF_CONDUCT.md).
