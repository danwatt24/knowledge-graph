# External Memory

A lightweight, SQLite-backed knowledge graph for maintaining evolving
understanding, preserving the reasoning behind current conclusions, and
connecting knowledge to its original sources.

## Get started with an agent

Open this repository or the installed package in an agent that can read
files and run local commands. Give it this prompt.

> Read [AGENTS.md](AGENTS.md) and set up External Memory for this agent.
> Reuse my existing setup if I have one. Otherwise, install the knowledge
> skill and create a local graph outside the project. Verify it works and
> tell me where my data lives.

You'll need Node.js and npm. No plugin, MCP server, or hosted account is required.

## Try the library

```sh
npm install external-memory
```

Try an in-memory graph, or use the [`xm` CLI](docs/usage.md#command-line).

```ts
import { KnowledgeGraph } from "external-memory";

const db = new KnowledgeGraph(":memory:");
db.migrate();

const project = db.createEntity("External Memory");
const topic = db.createTopic(project.id, "Purpose");

db.addRevision({
  topicId: topic.id,
  content: "Conversation summaries can omit decisions we need later.",
  conclusion: "Store each topic's current conclusion in a knowledge graph.",
});

console.log(db.getTopic(topic.id)?.conclusion);
```

## Documentation

- [Agent setup](docs/agent-setup.md) — Connect the bundled skill to a new or existing graph.
- [Concepts](docs/concepts.md) — How entities, topics, revisions, and sources fit together.
- [Usage](docs/usage.md) — Use the library or CLI, migrate a database, and take backups.
- [Development](docs/development.md) — Build, test, package, and author migrations.
