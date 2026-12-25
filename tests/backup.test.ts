import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { KnowledgeGraph } from "../src/index.js";

it("backs up the graph independently of later revisions", async ({ onTestFinished }) => {
  const directory = mkdtempSync(join(tmpdir(), "external-memory-backup-"));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
  const destination = join(directory, "backup.db");
  const db = new KnowledgeGraph(":memory:");
  db.migrate();
  const entity = db.createEntity("Project");
  const topic = db.createTopic(entity.id, "Architecture");
  const sources = [{ kind: "conversation", locator: { spanId: 123 } }];
  const first = db.addRevision({
    topicId: topic.id,
    content: "Initial",
    conclusion: "First",
    sources,
  });

  await db.backup(destination);
  db.addRevision({ topicId: topic.id, content: "Updated", conclusion: "Current" });

  const backup = new KnowledgeGraph(destination);
  expect(backup.getTopic(topic.id)?.conclusion).toBe("First");
  expect(backup.getRevisions(topic.id)).toEqual([{ ...first, sources }]);
  expect(db.getTopic(topic.id)?.conclusion).toBe("Current");
});
