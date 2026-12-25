# Set up External Memory for an agent

Use this guide when the user requests setup. The goal is for the agent to
reach the same graph from a future session in a different working directory.

## 1. Check what already exists

Identify the host agent, its supported skill locations and the requested
scope. Check for an installed `knowledge` skill, a configured command and
an existing graph. Follow symlinks to understand which package owns them.

If an expected database is missing or two configurations conflict, resolve
that with the user before opening either path. Even a read can create or
migrate a database.

Check the host's instructions and write permissions for the graph and any
automatic backups. A rule such as “do not modify files during discussions”
can also block SQLite writes. If that conflicts with the user's intent,
propose an exception limited to routine graph writes and automatic
backups. Preserve restrictions on project edits and the skill's confirmation
rules. Get the user's approval before changing host instructions.

If the host supplies a command and database, keep its backup policy. Reuse
the installed skill or register the bundled skill with that command as in
step 3, then go to step 4. Reuse a working standalone setup the same way.

## 2. Prepare the standalone CLI

Reuse a working installation if available. Check `node --version` and
`npm --version`. The CLI requires Node.js 22.18+ on the 22.x line or 24.2+.
For a new install, choose a persistent user-owned directory such as
`~/.local/share/external-memory`.

```sh
npm install --prefix "$HOME/.local/share/external-memory" external-memory
"$HOME/.local/share/external-memory/node_modules/.bin/xm" --db :memory: entities
```

Expect `[]`. This checks the CLI, SQLite and migrations without creating
personal data. The package root is `node_modules/external-memory` under that
prefix. If the user prefers a source checkout, follow the
[build instructions](development.md#build-and-test) and use
`node "/absolute/path/to/checkout/dist/cli.js"` instead.

## 3. Connect the skill to the graph

For standalone use, honor the user's preferred database path. For a new
personal graph, suggest `~/.external-memory/knowledge.db`. Expand it to an
absolute path and create its parent directory. Keep data outside repositories,
package directories and temporary caches.

Install [the bundled skill](../skills/knowledge/SKILL.md) from the package
root using the host's supported mechanism. For a host that loads skills, copy
`skills/knowledge/` into its user skills directory. Preserve existing skills
and local edits. In a **new installed copy**, replace the command selection
instructions under `Choose the command` with the actual command prefix for
this machine. Keep the recovery guidance and the rest of the skill intact.
For example, adapt these paths and quoting to the user's environment.

```sh
"/absolute/path/to/node_modules/.bin/xm" --db "/absolute/path/to/knowledge.db"
```

The skill uses `knowledge` as shorthand for that prefix. If the host has no
skill support, give the user the command and skill path for manual use.
Explain any host restrictions or reload needed for discovery.

## 4. Verify and report

From outside the installation directory, run the configured command with `entities`.
For a new standalone graph, this creates the file and applies migrations.
Verify the file exists at the intended path and a second invocation returns
the expected JSON array. Leave the graph free of test records.

Check the host's skill list for `knowledge` if available. Report the command,
database and skill locations, what was verified, and any remaining steps.
Mention that the standalone CLI does not create backups. A working CLI alone
does not verify agent discovery.
