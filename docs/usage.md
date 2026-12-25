# Using External Memory

Choose the library for programmatic access, the [CLI](#command-line) for
shell commands, or [agent setup](agent-setup.md) to connect an agent.

## Installation

Use Node.js 22.18+ on the 22.x line or 24.2+. In your project, run

```sh
npm install external-memory
```

The package exports ES modules and TypeScript declarations. The examples
below use a fresh database to [record External Memory's purpose](concepts.md)
without changing an existing graph.

## Library

### Create a topic and revise it

Pass a database path in an existing directory to persist the graph, or use
`:memory:` for an isolated example. Call `migrate()` before using the library.

```ts
import { KnowledgeGraph, type Topic } from "external-memory";

const db = new KnowledgeGraph(":memory:");
db.migrate();

const project = db.createEntity("External Memory");
const topic = db.createTopic(project.id, "Purpose");

const first = db.addRevision({
  topicId: topic.id,
  content: "Conversation summaries can omit decisions we need later.",
  conclusion: "Store each topic's current conclusion in a knowledge graph.",
});

const second = db.addRevision({
  topicId: topic.id,
  content: "A conclusion alone doesn't explain why we changed our minds.",
  conclusion:
    "Store each topic's current conclusion in the graph and keep the reasoning behind each revision.",
  sources: [{ kind: "commit", locator: { repo: "danwatt24/external-memory", sha: "e120409" } }],
});

const topics: Topic[] = db.getTopics(project.id);
console.log(db.getTopic(topic.id)?.conclusion);
console.log(db.getRevisions(topic.id));
```

A new topic starts with `currentRevisionId` and `conclusion` set to `null`.
Each `addRevision()` requires a conclusion. In one transaction it inserts
the revision and its sources, then updates the topic's pointer and timestamp.
Here, `second.previousRevisionId` equals `first.id`.

| Read | Result |
| --- | --- |
| `db.getEntities()` | All entities in ascending ID order. |
| `db.getTopics(project.id)` | The entity's topics with their current conclusions. |
| `db.getTopic(topic.id)` | One topic with its current conclusion, or `undefined` for an unknown ID. |
| `db.getRevisions(topic.id)` | History in ascending ID order, including each conclusion and its sources. |

### Attach and follow sources

Continue with the same graph. Set exactly one of `entityId`, `topicId`, or
`revisionId`. You choose the `kind` and supply a JSON-serializable `locator`.

```ts
db.addSource({
  entityId: project.id,
  kind: "repository",
  locator: { url: "https://github.com/danwatt24/external-memory" },
});
db.addSource({ topicId: topic.id, kind: "file", locator: { path: "README.md" } });

const files = db.getSources({ topicId: topic.id });
const evidence = db.getSources({ revisionId: second.id });
```

`files` contains only the README. `evidence` contains the commit
supplied with the second revision. `getSources()` returns direct references
ordered by kind then ID, including each source's ID and owner columns.
The sources nested in `getRevisions()` contain only `kind` and `locator`.

## Command line

For the `xm` command on your PATH, run `npm install --global external-memory`.
For a project install, use `./node_modules/.bin/xm` in place of `xm` below.
From a built checkout, use `node dist/cli.js`.

Supply `--db` first. The CLI opens and migrates the database before running
the command, so even a read can create or modify a file. Results go to
stdout as JSON. The standalone CLI takes no backups.

Start with a new file in a scratch directory. The examples assume the first
entity and topic each receive ID 1. Use the returned IDs on an existing graph.

```sh
xm --db ./example.db create-entity --name "External Memory"
xm --db ./example.db create-topic --entity 1 --name "Purpose"
xm --db ./example.db revise --topic 1 \
  --content "Conversation summaries can omit decisions we need later." \
  --conclusion "Store each topic's current conclusion in a knowledge graph."
xm --db ./example.db revise --topic 1 \
  --content "A conclusion alone doesn't explain why we changed our minds." \
  --conclusion "Store each topic's current conclusion in the graph and keep the reasoning behind each revision."
xm --db ./example.db topic --topic 1
xm --db ./example.db revisions --topic 1
```

See the [knowledge skill](../skills/knowledge/SKILL.md) for the full command
set, including `add-source`, `sources`, and repeated `--source` and `--span` flags.

### Run commands from a host application

Import `runCommand` from `external-memory/cli` to supply your own graph and
backup policy. Pass the command arguments without `--db`. This example
snapshots the database after a migration and after each successful write.

```ts
import { KnowledgeGraph } from "external-memory";
import { runCommand } from "external-memory/cli";

const graph = new KnowledgeGraph("./knowledge.db");
const snapshot = "./knowledge-backup.db";
if (graph.migrate()) await graph.backup(snapshot);

const { result, changed } = runCommand(graph, process.argv.slice(2));
if (changed) await graph.backup(snapshot);
console.log(JSON.stringify(result, null, 2));
```

`changed` is true for a successful write and false for a read. Errors propagate
to the caller. To use this host with the skill, expose a `knowledge` npm script
and link the host's `skills/knowledge/SKILL.md` to the packaged skill file.
Install the host's skill directory so the agent can find the script.

## Migrations

`db.migrate()` returns `true` if it applied any migrations and `false` if the
graph was already current. The library resolves the packaged migrations
relative to itself, independent of the working directory.

When upgrading a graph that stored conclusions on topics, each conclusion
moves to that topic's highest-ID revision. Earlier conclusions remain
`null` because the previous schema only retained the latest one. A topic
with a conclusion but no revision stops the migration to preserve the data.
Existing revision source links and locators survive the move to the shared
sources table. The old span-based source schema is unsupported.

## Backups

```ts
await db.backup("./knowledge-backup.db");
```

A snapshot includes the entire SQLite database and its migration history.
Use a separate destination file in an existing directory. Reusing a path
replaces the previous snapshot. Await the backup before making changes you
want to exclude.

The caller controls timing, retention, and error handling. If a backup fails
after a write, the write is already committed. Check the graph before retrying.
