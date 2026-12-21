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

function legacyDatabase(path: string) {
  const sqlite = new Database(path);
  sqlite.exec(readFileSync(new URL("../migrations/0000_initial.sql", import.meta.url), "utf8"));
  return sqlite;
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
  expect(topic).toMatchObject({ currentRevisionId: null, conclusion: null });
  expect(db.getTopic(topic.id)).toEqual(topic);
  expect(db.getTopics(entity.id)).toEqual([topic]);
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

  // @ts-expect-error JavaScript callers can omit the required conclusion.
  expect(() => db.addRevision({ topicId: topic.id, content: "Missing conclusion" })).toThrow(
    "A revision requires a conclusion",
  );
  expect(db.migrate()).toBe(false);
  expect(db.getTopic(topic.id)).toMatchObject({
    currentRevisionId: second.id,
    conclusion: "Current",
  });
  expect(db.getTopics(entity.id)).toEqual([db.getTopic(topic.id)]);
  expect(first).toMatchObject({ previousRevisionId: null, conclusion: "First" });
  expect(second.conclusion).toBe("Current");
  expect(db.getRevisions(topic.id)).toEqual([
    { ...first, sources },
    { ...second, sources: [] },
  ]);
  expect(second.previousRevisionId).toBe(first.id);
});

it("adopts matching existing tables without changing their data or unrelated tables", () => {
  const path = databasePath();
  const sqlite = legacyDatabase(path);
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
  expect(sqlite.prepare("SELECT * FROM knowledge_graph_migrations").all()).toHaveLength(3);
  sqlite.close();
});

it("recreates lost migration history without deleting existing knowledge", () => {
  const path = databasePath();
  const db = new KnowledgeGraph(path);
  db.migrate();
  const entity = db.createEntity("Preserved");
  const topic = db.createTopic(entity.id, "Evidence");
  const file = db.addSource({ topicId: topic.id, kind: "file", locator: "README.md" });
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
  expect(db.getSources({ topicId: topic.id })).toEqual([file]);
  expect(db.getTopic(topic.id)?.conclusion).toBe("Understanding");
  expect(sqlite.prepare("SELECT * FROM knowledge_graph_migrations").all()).toHaveLength(3);
  sqlite.close();
});

it("moves each legacy conclusion to its latest revision and preserves the chain", () => {
  const path = databasePath();
  const sqlite = legacyDatabase(path);
  sqlite.exec(`
    INSERT INTO entities VALUES (1, 'Project', 'created', 'updated');
    INSERT INTO topics VALUES
      (1, 1, 'Architecture', 'Second', 'created', 'updated'),
      (2, 1, 'Usage', 'Other', 'created', 'updated'),
      (3, 1, 'Empty', NULL, 'created', 'updated');
    INSERT INTO revisions VALUES
      (7, 1, 'Initial observation', NULL, 'first'),
      (8, 1, 'New evidence', 7, 'second'),
      (9, 2, 'Other evidence', NULL, 'third');
    INSERT INTO revision_sources VALUES
      (7, 'conversation', '{"spanId":123}'),
      (7, 'conversation', '{"spanId":456}'),
      (9, 'file', '{"path":"README.md"}');
  `);

  const db = new KnowledgeGraph(path);
  expect(db.migrate()).toBe(true);
  expect(db.getTopics(1)).toMatchObject([
    { id: 1, currentRevisionId: 8, conclusion: "Second", updatedAt: "updated" },
    { id: 2, currentRevisionId: 9, conclusion: "Other" },
    { id: 3, currentRevisionId: null, conclusion: null },
  ]);
  expect(db.getRevisions(1)).toMatchObject([
    {
      id: 7,
      previousRevisionId: null,
      conclusion: null,
      sources: [
        { kind: "conversation", locator: { spanId: 123 } },
        { kind: "conversation", locator: { spanId: 456 } },
      ],
    },
    { id: 8, previousRevisionId: 7, conclusion: "Second" },
  ]);
  expect(db.getSources({ revisionId: 9 })).toMatchObject([
    { entityId: null, topicId: null, revisionId: 9, kind: "file", locator: { path: "README.md" } },
  ]);
  expect(sqlite.pragma("table_info(revision_sources)")).toEqual([]);
  const next = db.addRevision({ topicId: 1, content: "Update", conclusion: "Third" });
  expect(next.previousRevisionId).toBe(8);
  expect(sqlite.pragma("foreign_key_check")).toEqual([]);
  sqlite.close();
});

it("leaves legacy data intact if a conclusion has no revision to receive it", () => {
  const path = databasePath();
  const sqlite = legacyDatabase(path);
  sqlite.exec(`
    INSERT INTO entities VALUES (1, 'Project', 'created', 'updated');
    INSERT INTO topics VALUES (1, 1, 'Usage', 'Standalone', 'created', 'updated');
  `);
  expect(() => new KnowledgeGraph(path).migrate()).toThrow();
  expect(sqlite.prepare("SELECT conclusion FROM topics").get()).toEqual({
    conclusion: "Standalone",
  });
  sqlite.close();
});

it("reads and extends the pointed revision even when a higher ID exists", () => {
  const path = databasePath();
  const db = new KnowledgeGraph(path);
  db.migrate();
  const entity = db.createEntity("Project");
  const { id: topicId } = db.createTopic(entity.id, "Architecture");
  const first = db.addRevision({ topicId, content: "Initial", conclusion: "First" });
  db.addRevision({ topicId, content: "Updated", conclusion: "Second" });

  const sqlite = new Database(path);
  sqlite.prepare("UPDATE topics SET current_revision_id = ? WHERE id = ?").run(first.id, topicId);
  sqlite.close();
  expect(db.getTopic(topicId)?.conclusion).toBe("First");
  const next = db.addRevision({ topicId, content: "Reconsidered", conclusion: "Third" });
  expect(next.previousRevisionId).toBe(first.id);
  expect(db.getRevisions(topicId).map((revision) => revision.conclusion)).toEqual([
    "First",
    "Second",
    "Third",
  ]);
});
