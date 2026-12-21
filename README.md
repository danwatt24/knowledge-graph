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
migrations. It returns `true` if at least one migration ran and `false` if the
database was already up to date. Migration files are included in the package and
resolved relative to the library, independent of the consumer's working directory.

Migration history is kept in `knowledge_graph_migrations`, separate from other
applications' Drizzle history. The first three migrations can recreate lost history
for matching graph tables. They do not convert the old span-based source schema.

After changing the schema, run `npm run db:generate -- --name <change>` and review
the generated SQL before packaging. Future migrations must be evaluated separately
for safe reruns; Drizzle normally tracks and applies each migration once.

## Topics and revisions

A new topic has `currentRevisionId: null` and `conclusion: null`. Each call to
`addRevision()` records the observation or reasoning in `content` and requires
the resulting understanding in `conclusion`. The new revision links to the
topic's previous current revision via `previousRevisionId`. In one transaction
the graph saves the revision and its sources, then updates the topic's pointer
and timestamp. Earlier revisions stay intact.

`getTopic()` and `getTopics()` return the current revision's conclusion directly
on the topic. `getRevisions()` returns the history in ascending ID order with
each revision's conclusion and sources.

When upgrading, each existing topic's conclusion moves to its highest-ID
revision. Earlier revisions have a null conclusion because the original schema
only kept the latest one. A topic with a conclusion and no revision stops the
migration so the conclusion can be recovered.

## Sources

Each source belongs to exactly one entity, topic, or revision. An owner can
have multiple sources, including several of the same kind. The caller defines
the `kind` and supplies a JSON-serializable `locator`.

```ts
const project = db.createEntity("Project");
const topic = db.createTopic(project.id, "Architecture");
db.addSource({ entityId: project.id, kind: "repository", locator: { path: "./project" } });
db.addSource({ topicId: topic.id, kind: "file", locator: { path: "README.md" } });
const files = db.getSources({ topicId: topic.id });
```

Use `{ revisionId }` to attach or retrieve sources for an existing revision.
`getSources()` returns only the requested owner's sources, ordered by kind
then ID. Each result includes its ID and owner columns. `addRevision()` still
accepts `sources` as an array of `{ kind, locator }` objects and `getRevisions()`
returns that same format. The migration preserves existing revision links
and locators.

## Backups

```ts
await db.backup("/path/to/knowledge-backup.db");
```

This saves a snapshot of the entire SQLite database, including migration history.
Use a separate file in an existing directory. Reusing a backup path replaces the
previous snapshot. Await the backup before making changes you want to exclude.
The caller controls timing and retention and handles any errors.
