# stackmarbles

[![Tests](https://github.com/barangokcekli/stackmarbles/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/barangokcekli/stackmarbles/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![Works with Claude Code and Codex](https://img.shields.io/badge/works_with-Claude_Code_%C2%B7_Codex-d97757)
[![Live demo](https://img.shields.io/badge/live_demo-open-ffc931)](https://barangokcekli.github.io/stackmarbles/)

Ask your coding agent how a system works, and get a 3D marble machine in one HTML file. Every request is a marble. Kill a part and watch what breaks.

![Orders roll from a phone through an API and a queue into a database. The database dies, the queue fills up, and the API turns new orders away.](docs/queue.gif)

**[Try it in your browser](https://barangokcekli.github.io/stackmarbles/)**, nothing to install.

## Install

You need [Node.js](https://nodejs.org) 18 or newer. There is nothing to install with npm.

### Claude Code

Type these two lines in Claude Code:

```
/plugin marketplace add barangokcekli/stackmarbles
/plugin install stackmarbles@stackmarbles
```

### Codex

Run this in a terminal:

```bash
git clone https://github.com/barangokcekli/stackmarbles.git
mkdir -p ~/.agents/skills
cp -R stackmarbles/skills/stackmarbles ~/.agents/skills/
```

Then start a new session.

### Another agent

If it reads `SKILL.md` files, copy the folder `skills/stackmarbles` to the place where it looks for skills. We have only tried Claude Code and Codex.

## Use

Ask in your own words, in any language:

> How does Kafka work? Show me what happens when a consumer dies.

> Show me how this repo works, and what breaks when Redis goes down.

> DNS nasıl çalışır? Bana göster.

You get one HTML file. Open it with a double click. It works offline, and you can send it to anyone.

- Press the yellow button to kill a part, and press it again to bring the part back.
- Click a machine to open it. Drag to look around.
- Add `?demo=1` to the address to play the whole story by itself.

## Four systems to break

| | |
|---|---|
| **The database dies.** Orders wait in the queue, and customers notice nothing until the queue is full. | [Open](https://barangokcekli.github.io/stackmarbles/queue.html) |
| **The cache dies.** The database is healthy, but it is too slow to answer every page view. | [Open](https://barangokcekli.github.io/stackmarbles/cache.html) |
| **A server dies.** One request in three fails until the health check notices. | [Open](https://barangokcekli.github.io/stackmarbles/balancer.html) |
| **A Kafka consumer dies.** Its partition fills up until the other consumer takes over. | [Open](https://barangokcekli.github.io/stackmarbles/kafka.html) |

![The cache is dead, the connection pool is full, and the reader sees an error](docs/cache.png)

![Consumer B is dead, and its events wait in partition 1](docs/kafka.png)

## Write a system by hand

A system is one JSON file:

```json
{
  "title": "What happens when the printer dies?",
  "every": 0.7,
  "loop": 28,
  "replyAt": "spool",
  "nodes": [
    { "id": "me", "shape": "phone", "label": "Me", "ok": "Sent to printer", "fail": "Too many jobs" },
    { "id": "spool", "shape": "tube", "label": "Print queue", "capacity": 8, "pace": 0.4 },
    { "id": "printer", "shape": "box", "label": "Printer", "parts": ["Paper", "Ink", "Rollers"] }
  ],
  "links": [["me", "spool"], ["spool", "printer"]],
  "failure": {
    "node": "printer", "from": 9, "to": 19,
    "kill": "Jam the printer", "restore": "Clear the jam"
  },
  "open": [{ "node": "printer", "from": 3, "to": 7 }],
  "say": {
    "normal": "Each marble is one print job.",
    "down": "The printer is jammed. Jobs wait in the queue.",
    "full": "The queue is full. New jobs are refused.",
    "recovering": "The jam is gone. The queue drains."
  },
  "note": "Real printers jam more often than this one."
}
```

Save it as `mine.json` in `skills/stackmarbles`, and run `node build.mjs mine.json` there. You get `mine.html`. If something is wrong, the command tells you what. If the file is right, it plays the story once and reports what the viewer will see: how many answers fail, when a queue is full, and how the load moves.

Every field is described in [SKILL.md](skills/stackmarbles/SKILL.md#the-json-file).

## What is real and what is not

The queue lengths, refused requests and recovery come from a small simulation, not from a drawn animation. The numbers are chosen so that you can follow them by eye. They are not measurements of a real system, and the tool does not predict how yours will behave.

## Limits today

- One part can die per system.
- Links form a line or a tree. Loops, joins and retries are not supported.
- A dead part refuses at once. Slow and hanging parts are not supported.

## Work on the engine

```bash
npm ci
npm start          # http://127.0.0.1:5173/?system=kafka, reads the engine files directly
npm run template   # rebuilds the page template after an engine change
npm run demo       # rebuilds the live demo in docs/
npm test           # the simulation and the single-file build
npm run check      # every example in a real browser, needs Google Chrome
```

## License

[MIT](LICENSE). Use it for anything. Built with [three.js](https://threejs.org).
