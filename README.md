# stackmarbles

See how a software system works in 3D, then kill a part and watch what breaks. Every request is a marble.

![Orders roll from a phone through an API and a queue into a database. The database dies, the queue fills up, and the API turns new orders away.](docs/queue.gif)

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/barangokcekli/stackmarbles.git
cd stackmarbles
npm install
npm start
```

Open http://127.0.0.1:5173. Press the yellow button to kill a part. Click a machine to open it. Drag to look around.

## Three systems to break

| | |
|---|---|
| **The database dies.** Orders wait in the queue, and customers notice nothing until the queue is full. | `?system=queue` |
| **The cache dies.** The database is healthy, but it is too slow to answer every page view. | `?system=cache` |
| **A server dies.** One request in three fails until the health check notices. | `?system=balancer` |

![The cache is dead, the connection pool is full, and the reader sees an error](docs/cache.png)

![Server B is dead, and the load balancer sends its work to servers A and C](docs/balancer.png)

Add `&demo=1` to play the whole story without touching anything.

## Build your own

A system is one JSON file. Save this as `systems/mine.json` and open `?system=mine`:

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
  }
}
```

If something in the file is wrong, the page tells you what.

| Field | Meaning |
|---|---|
| `every` | Seconds between two marbles |
| `loop` | Length of the demo story in seconds, a multiple of `every` |
| `replyAt` | The node that answers the user early, before the work is done. Leave it out if the user waits for the end. |
| `shape` | `phone`, `box`, `rack`, `tray`, `stack` or `tube` |
| `parts` | Up to three names that show when the machine opens |
| `capacity`, `pace` | For a `tube`: how many marbles fit, and the seconds between two departures |
| `hit` | For a cache: the share of requests it answers by itself, such as `0.75` |
| `split`, `detect` | For a load balancer: deal marbles to several nodes, and the seconds until it notices a dead one |
| `failure` | The part that dies, when it dies in the demo story, and the button texts |

## What is real and what is not

The queue lengths, refused requests and recovery come from a small simulation, not from a drawn animation. The numbers are chosen so that you can follow them by eye. They are not measurements of a real system, and the tool does not predict how yours will behave.

## Limits today

- One part can die per system.
- Links form a line or a tree. Loops and joins are not supported.

Next: a skill for Claude and Codex that writes the JSON file from a question or a repository.

## Tests

```bash
npm test         # the simulation
npm run check    # every system in a real browser, needs Google Chrome
```

## License

[MIT](LICENSE). Use it for anything. Built with [three.js](https://threejs.org).
