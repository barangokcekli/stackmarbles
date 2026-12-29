# Security policy

## Report a problem

Please do not open a public issue for a security problem. Use the [private report form](https://github.com/barangokcekli/stackmarbles/security/advisories/new). Only the maintainer can read it.

Tell us what an attacker can do, and add the smallest system file or steps that show it. This is a one-person project, so an answer can take a few days.

## Supported versions

Only the newest version on the `main` branch gets fixes.

## What matters here

- Text in a system file that runs as code in the built page.
- A built page that loads something from the network. It must work offline.
- `build.mjs` reading or writing a file that you did not name.
- Instructions in the skill that could make an agent do something harmful.

A page that you build contains the text of your system file. If you describe a private system, treat the page as private too.
