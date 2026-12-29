---
name: stackmarbles
description: Turns "How does X work?" or a code repository into an interactive 3D marble machine in one HTML file. Requests are marbles that roll through the real parts of the system, and the viewer can kill one part and watch what breaks. Use when the user wants to see, visualize, explain or teach how a software system, architecture, protocol or repository works, or asks "what happens when X goes down". Not for editable architecture diagrams, charts, or physical objects.
---

# stackmarbles

You write one JSON file that describes a system. `build.mjs` checks it, plays it, and turns it into one HTML page. You do not write any 3D code. `<skill>` below is the folder of this file. Node 18 or newer is the only requirement.

## Steps

1. **Learn the system first.**
   - For a repository: read the code. Find where a request enters, which processes and stores it passes, and what the code does when one of them fails: timeouts, retries, queue limits, fallbacks. Use names from the code. Note the file and line behind every node and link. Leave out what you did not find.
   - For a general question: use what you know, and check the failure behavior in the official documentation if you have web access.
2. **Know the limits before you choose the story.** One failure per page. No loops, joins, retries, or slow and hanging nodes. A node cannot ask several others in turn: when a part does that by itself, such as a DNS resolver, draw it as one machine and name the steps in its `parts`, not as a chain of nodes. If the honest answer needs something from this list, tell the user and leave it out. Do not draw a wrong picture to make it fit.
3. **Pick one failure that teaches something.** The best one surprises: a healthy part drowns because another part died, or users notice nothing for a while. Write the lesson down in one sentence before you write any JSON. For "How does X work?", the calm part of the story explains the normal path, and the failure shows why the parts are there.
4. **Choose 3 to 6 nodes.** Keep only parts that matter to that lesson. A separate process, store or service is a node. A step inside one process is a name in `parts`.
5. **Write the JSON.** Start from the closest file in `<skill>/examples/`: `queue.json` (work waits), `cache.json` (load moves to a slower part), `balancer.json` (several equal targets), `kafka.json` (another worker takes over).
6. **Build it:** `node <skill>/build.mjs system.json system.html`. Fix every error. Fix each warning, or tell the user why it is right to keep it.
7. **Compare your words with the report.** The report says how many answers failed, when a tube was full, and how load moved. Every text in `say` must match it. If the report contradicts how the real system behaves, change the model, not only the text.
8. **Look at it** if you have a browser tool: open the page with `?demo=1&t=<seconds>` at a normal moment and during the failure. Check that names are readable and nothing important is hidden.
9. **Hand it over:** the path of the HTML file, the lesson in one sentence, and what you simplified. For a repository, add the list of files behind each node. Say plainly which numbers you chose for the eye and which come from the code. If you found a bug on the way, report it separately, with file and line.

Write all text in the user's language, and use one language on the page. Set `"lang"` and `"ui"` when that is not English.

## The JSON file

| Field | Meaning |
|---|---|
| `title` | A question, such as "What happens when the database dies?" |
| `lang`, `ui` | Optional. Page language, and `{ "hint": "Click a machine to open it.", "of": "of", "note": "What is simplified" }` in that language. `of` stands in "Queue: 3 of 10"; use "/" where a word reads badly |
| `every` | Seconds between two marbles. 0.5 to 1 is easy to follow |
| `loop` | Length of the demo story in seconds, 24 to 45. It must be a multiple of `every` |
| `replyAt` | The node that answers the user before the work is done, such as a queue. Leave it out when the user waits for the end |
| `nodes` | See below |
| `links` | `[["from", "to"], ...]`. A line or a tree: one link into each node |
| `failure` | `{ "node", "from", "to", "kill", "restore" }`: what dies, when it dies in the story, and the two button texts |
| `open` | `[{ "node", "from", "to" }]`: machines that open in the story to show their parts. Use calm moments. Only nodes with `parts`, and `to` at least 0.8 s before the loop ends |
| `say` | Captions, one or two short sentences each: `normal`, `down`, `recovering`, and when they happen `full` (a tube is full) `detected` (a load balancer or a consumer group noticed) and `expired` (saved answers ran out) |
| `note` | What you simplified and which numbers are not real, 2 to 4 sentences. It stays on the page, so it survives sharing |

Every node has `id`, `label` (1 to 3 words) and `shape`. Most can have `parts`, up to three names shown when the machine opens. `time` is the seconds a marble spends inside, 0.7 if you leave it out.

| Shape | Use it for | Extra fields |
|---|---|---|
| `phone` | Whoever sends requests. Exactly one, at the start | `ok`, `fail`: screen texts, up to 3 words |
| `box` | A service, gateway, broker or load balancer | |
| `rack` | A server, worker or consumer | |
| `tray` | A cache or lookup table | |
| `stack` | A database, log or disk | |
| `tube` | Anything where work waits: queue, connection pool, partition, thread pool | `capacity` (1 to 14), `pace`: seconds between two departures. One link out, no `parts`. Optional `takeover`: `{ "by": "other-node", "after": 7 }` sends its marbles to another machine once its own has been dead that long |

Any machine can also have:
- `hit`: the share it answers alone, such as `0.75`. The rest goes to the next node. When it is dead, everything goes on. Add `ttl` when saved answers expire: while the source behind it is dead (so `failure.node` must be behind the cache), they run out one by one within that many seconds. The caption `expired` shows when the last one is gone. In normal running nothing expires, and after the outage the cache is full again at once: say so in `note`.
- `split: true`: deals marbles to its next nodes in turn. With `detect`, it stops sending to a dead node after that many seconds. Without `detect`, it skips a dead node at once. `loop / every` must divide by the number of targets.

## How the simulation behaves

- A dead node refuses marbles. The sender gets a red marble back.
- A tube in front of a dead node holds its marbles until the node is back. A full tube refuses new ones.
- After an early answer (`replyAt`), a refused marble falls off the track: it is lost, and the user was told OK.
- `pace` limits throughput. If `pace` is larger than `every`, the tube fills even when nothing is broken.
