# knowledge-graph

SQLite-backed entities, topics, conclusions, revisions, and source references.

## Build and package

```sh
npm install
npm run build
npm pack
```

`npm pack` builds automatically and produces `knowledge-graph-1.0.0.tgz`.
Install the tarball in a consuming project:

```sh
npm install /path/to/knowledge-graph-1.0.0.tgz
```

## Use

```ts
import { KnowledgeGraph, type Topic } from "knowledge-graph";

const db = new KnowledgeGraph("/path/to/knowledge.db");
db.migrate();
const topics: Topic[] = db.getTopics(1);
```

The package exports ES modules and TypeScript declarations. The consumer supplies
the database path. Call `db.migrate()` explicitly to create tables and apply pending
migrations. Migration files are included in the package and resolved relative to
the library, independent of the consumer's working directory.

The initial migration assumes any existing graph tables match the current schema.
It preserves those tables and their data and can run again if migration history
is removed. It does not convert the old span-based source schema. History is kept
in `knowledge_graph_migrations`, separate from other applications' Drizzle history.

After changing the schema, run `npm run db:generate -- --name <change>` and review
the generated SQL before packaging. Future migrations must be evaluated separately
for safe reruns; Drizzle normally tracks and applies each migration once.
