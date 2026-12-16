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
import { RelationalDb, type Topic } from "knowledge-graph";

const db = new RelationalDb("/path/to/knowledge.db");
const topics: Topic[] = db.getTopics(1);
```

The package exports ES modules and TypeScript declarations. The consumer supplies
the database path. Opening a database does not create or migrate its tables;
schema setup is not yet included in the library API.
