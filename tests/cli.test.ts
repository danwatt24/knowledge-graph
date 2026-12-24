import { expect, it } from "vitest";
import { runCommand } from "../src/cli.js";
import { KnowledgeGraph } from "../src/index.js";

it("reports writes separately from reads on the caller's graph", () => {
  const graph = new KnowledgeGraph(":memory:");
  graph.migrate();
  const run = (...args: string[]) => runCommand(graph, args);

  expect(run("create-entity", "--name", "Project").changed).toBe(true);
  expect(run("create-topic", "--entity", "1", "--name", "Storage").changed).toBe(true);
  expect(run("entities")).toEqual({ result: graph.getEntities(), changed: false });
  expect(run("topics", "--entity", "1")).toEqual({ result: graph.getTopics(1), changed: false });

  const file = JSON.stringify({ kind: "file", locator: { path: "README.md" } });
  const revision = run(
    "revise",
    "--topic",
    "1",
    "--content",
    "Read the docs",
    "--conclusion",
    "SQLite",
    "--span",
    "123",
    "--source",
    file,
  );
  expect(revision.changed).toBe(true);
  expect(run("topic", "--topic", "1")).toMatchObject({
    changed: false,
    result: { conclusion: "SQLite" },
  });
  expect(run("revisions", "--topic", "1")).toMatchObject({
    changed: false,
    result: [{ sources: [{ kind: "conversation", locator: { spanId: 123 } }, JSON.parse(file)] }],
  });

  const attached = run("add-source", "--entity", "1", "--source", file);
  expect(attached.changed).toBe(true);
  expect(run("sources", "--entity", "1")).toEqual({ changed: false, result: [attached.result] });
  expect(() => run("add-source", "--entity", "1", "--topic", "1", "--source", file)).toThrow(
    "Specify exactly one",
  );
});
