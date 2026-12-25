# Development

## Build and test

Use Node.js 22.18+ on the 22.x line or 24.2+ for the standalone CLI.
From a fresh checkout, install the locked dependencies and run the checks.

```sh
npm ci
npm run typecheck
npm test
npm run format:check
npm run build
node dist/cli.js --db :memory: entities
```

The last command should print `[]`. The build emits JavaScript and TypeScript
declarations into `dist/`. Rebuild after editing source files when testing
with a consumer linked to the checkout.

## Package for a consumer

```sh
npm pack
```

The `prepack` script builds the library and CLI. The archive also includes
migrations, the knowledge skill, and documentation. In a scratch project,
install the file printed by `npm pack` and verify the CLI.

```sh
npm install /path/to/external-memory-0.1.0.tgz
./node_modules/.bin/xm --db :memory: entities
```

## Author a migration

1. Update `src/schema.ts` and generate a named migration. For example,
   `npm run db:generate -- --name add_topic_index`.
2. Review the generated SQL for existing databases. Add any data transfers
   before dropping old columns or tables. Keep the SQL, schema snapshot,
   and updated `migrations/meta/_journal.json` together in version control.
3. Test on a fresh database and a disposable copy of the previous schema.
   Check that IDs, relationships, conclusions, and source locators survive.
   Verify that `migrate()` returns `true` on upgrade and `false` on a rerun.
4. Run the checks above and package the result. Verify that the installed
   CLI can find the migration files from outside the repository.

Drizzle reads the journal to locate the SQL files. Each database records
applied migrations in `knowledge_graph_migrations`. The first three migrations
can rebuild lost history for matching graph tables. Evaluate that scenario
for each new migration, especially operations that cannot safely run twice.
Use temporary databases for these checks.
