# stackmarbles

See how a software system works in 3D, then kill a part and watch what breaks. Every request is a marble.

**[Try it in your browser](https://barangokcekli.github.io/stackmarbles/)**, nothing to install.

![Orders roll from a phone through an API and a queue into a database. The database dies, the queue fills up, and the API turns new orders away.](docs/queue.gif)

## Use it with Claude or Codex

Ask a question, or point at a repository:

> How does Kafka work? Show me what happens when a consumer dies.

> Show me how this repo works, and what breaks when Redis goes down.

You get one HTML file. It opens with a double click, works offline, and you can send it to anyone.

**Claude Code** (2.1.275 or later):

```
/plugin install stackmarbles --marketplace barangokcekli/stackmarbles
```

**Codex, and other agents that read skills:** copy the skill folder.

```bash
git clone https://github.com/barangokcekli/stackmarbles.git
mkdir -p ~/.agents/skills
cp -R stackmarbles/skills/stackmarbles ~/.agents/skills/
```

The only requirement is [Node.js](https://nodejs.org) 18 or newer. There is nothing to install with npm.

## Four systems to break

| | |
|---|---|
| **The database dies.** Orders wait in the queue, and customers notice nothing until the queue is full. | `queue.json` |
| **The cache dies.** The database is healthy, but it is too slow to answer every page view. | `cache.json` |
| **A server dies.** One request in three fails until the health check notices. | `balancer.json` |
| **A Kafka consumer dies.** Its partition fills up until the other consumer takes over. | `kafka.json` |

Build one and open the HTML file:

```bash
cd stackmarbles/skills/stackmarbles
node build.mjs examples/kafka.json kafka.html
```

Press the yellow button to kill a part. Click a machine to open it. Drag to look around. Add `?demo=1` to the address to play the whole story without touching anything.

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

Build it with `node build.mjs mine.json`. If something is wrong, the command tells you what. If the file is right, it plays the story once and reports what the viewer will see: how many answers fail, when a queue is full, and how the load moves.

Every field is described in [SKILL.md](skills/stackmarbles/SKILL.md#the-json-file).

## What is real and what is not

The queue lengths, refused requests and recovery come from a small simulation, not from a drawn animation. The numbers are chosen so that you can follow them by eye. They are not measurements of a real system, and the tool does not predict how yours will behave.

## Limits today

- One part can die per system.
- Links form a line or a tree. Loops, joins and retries are not supported.
- A dead part refuses at once. Slow and hanging parts are not supported.

## Work on the engine

```bash
npm install
npm start          # http://127.0.0.1:5173/?system=kafka, reads the engine files directly
npm run template   # rebuilds the page template after an engine change
npm run demo       # rebuilds the live demo in docs/
npm test           # the simulation and the single-file build
npm run check      # every example in a real browser, needs Google Chrome
```

## License

[MIT](LICENSE). Use it for anything. Built with [three.js](https://threejs.org).
