import Database from "better-sqlite3";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { KnowledgeGraph } from "../src/index.js";

const directories: string[] = [];

function databasePath() {
  const directory = mkdtempSync(join(tmpdir(), "knowledge-graph-migration-"));
  directories.push(directory);
  return join(directory, "knowledge.db");
}

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

it("initializes a fresh database and preserves revisions and JSON sources across reruns", () => {
  const db = new KnowledgeGraph(databasePath());
  expect(db.migrate()).toBe(true);
  const entity = db.createEntity("Project");
  const topic = db.createTopic(entity.id, "Architecture");
  const sources = [
    { kind: "github", locator: { path: "src/index.ts", commit: "abc" } },
    { kind: "github", locator: { path: "README.md", commit: "abc" } },
  ];
  const first = db.addRevision({
    topicId: topic.id,
    content: "Initial",
    conclusion: "First",
    sources,
  });
  const second = db.addRevision({ topicId: topic.id, content: "Updated", conclusion: "Current" });

  expect(db.migrate()).toBe(false);
  expect(db.getTopic(topic.id)?.conclusion).toBe("Current");
  expect(db.getRevisions(topic.id)).toEqual([
    { ...first, sources },
    { ...second, sources: [] },
  ]);
  expect(second.previousRevisionId).toBe(first.id);
});

it("adopts matching existing tables without changing their data or unrelated tables", () => {
  const path = databasePath();
  const sqlite = new Database(path);
  sqlite.exec(readFileSync(new URL("../migrations/0000_initial.sql", import.meta.url), "utf8"));
  sqlite.exec(`
    INSERT INTO entities VALUES (42, 'Existing', 'created', 'updated');
    CREATE TABLE __drizzle_migrations (marker TEXT);
    INSERT INTO __drizzle_migrations VALUES ('other application');
  `);
  const db = new KnowledgeGraph(path);
  expect(db.migrate()).toBe(true);
  expect(db.getEntities()).toEqual([
    { id: 42, name: "Existing", createdAt: "created", updatedAt: "updated" },
  ]);
  expect(sqlite.prepare("SELECT * FROM __drizzle_migrations").all()).toEqual([
    { marker: "other application" },
  ]);
  expect(sqlite.prepare("SELECT * FROM knowledge_graph_migrations").all()).toHaveLength(1);
  sqlite.close();
});

it("recreates lost migration history without deleting existing knowledge", () => {
  const path = databasePath();
  const db = new KnowledgeGraph(path);
  db.migrate();
  const entity = db.createEntity("Preserved");
  const topic = db.createTopic(entity.id, "Evidence");
  db.addRevision({
    topicId: topic.id,
    content: "Observation",
    conclusion: "Understanding",
    sources: [{ kind: "conversation", locator: { spanId: 123 } }],
  });
  const before = db.getRevisions(topic.id);
  const sqlite = new Database(path);
  sqlite.exec("DROP TABLE knowledge_graph_migrations");

  expect(db.migrate()).toBe(true);
  expect(db.migrate()).toBe(false);
  expect(db.getRevisions(topic.id)).toEqual(before);
  expect(db.getTopic(topic.id)?.conclusion).toBe("Understanding");
  expect(sqlite.prepare("SELECT * FROM knowledge_graph_migrations").all()).toHaveLength(1);
  sqlite.close();
});
