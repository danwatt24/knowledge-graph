#!/usr/bin/env node
import { parseArgs } from "node:util";
import { KnowledgeGraph, type SourceOwner } from "./index.js";

export function runCommand(db: KnowledgeGraph, argv: string[]) {
  const {
    positionals: [command],
    values: args,
  } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      entity: { type: "string" },
      topic: { type: "string" },
      revision: { type: "string" },
      name: { type: "string" },
      content: { type: "string" },
      conclusion: { type: "string" },
      span: { type: "string", multiple: true },
      source: { type: "string", multiple: true },
    },
  });

  function required(name: "entity" | "topic" | "name" | "content" | "conclusion") {
    const value = args[name];
    if (!value) throw new Error(`Missing --${name}`);
    return value;
  }

  function sourceOwner(): SourceOwner {
    const owners = (["entity", "topic", "revision"] as const).filter(
      (key) => args[key] !== undefined,
    );
    if (owners.length !== 1)
      throw new Error("Specify exactly one of --entity, --topic or --revision");
    const [owner] = owners;
    const id = Number(args[owner]);
    if (!Number.isSafeInteger(id) || id < 1) throw new Error(`Invalid --${owner} ID`);
    if (owner === "entity") return { entityId: id };
    if (owner === "topic") return { topicId: id };
    return { revisionId: id };
  }

  function readSources() {
    const conversations = (args.span ?? []).map((value) => {
      const spanId = Number(value);
      if (!Number.isSafeInteger(spanId) || spanId < 1) throw new Error("Invalid --span ID");
      return { kind: "conversation", locator: { spanId } };
    });
    const sources = (args.source ?? []).map((value) => {
      const source = JSON.parse(value);
      if (typeof source?.kind !== "string" || !source.kind.trim() || !("locator" in source)) {
        throw new Error("Expected --source JSON with a nonempty kind and a locator");
      }
      return { kind: source.kind, locator: source.locator };
    });
    return [...conversations, ...sources];
  }

  if ((args.source || args.span) && command !== "revise" && command !== "add-source") {
    throw new Error("Use --source or --span with revise or add-source");
  }

  let result;
  let changed = false;

  switch (command) {
    case "entities":
      result = db.getEntities();
      break;
    case "create-entity":
      result = db.createEntity(required("name"));
      changed = true;
      break;
    case "topics":
      result = db.getTopics(Number(required("entity")));
      break;
    case "create-topic":
      result = db.createTopic(Number(required("entity")), required("name"));
      changed = true;
      break;
    case "topic":
      result = db.getTopic(Number(required("topic")));
      if (!result) throw new Error(`Unknown topic ID: ${args.topic}`);
      break;
    case "revisions":
      result = db.getRevisions(Number(required("topic")));
      break;
    case "sources":
      result = db.getSources(sourceOwner());
      break;
    case "add-source": {
      const owner = sourceOwner();
      const sources = readSources();
      if (sources.length !== 1) throw new Error("Provide exactly one --source or --span");
      result = db.addSource({ ...owner, ...sources[0] });
      changed = true;
      break;
    }
    case "revise":
      result = db.addRevision({
        topicId: Number(required("topic")),
        content: required("content"),
        conclusion: required("conclusion"),
        sources: readSources(),
      });
      changed = true;
      break;
    default:
      throw new Error(
        "Choose entities, create-entity, topics, create-topic, topic, revisions, revise, sources, or add-source",
      );
  }

  return { result, changed };
}

if (import.meta.main) {
  const [flag, path, ...args] = process.argv.slice(2);
  if (flag !== "--db" || !path || path.startsWith("--") || !args.length) {
    throw new Error("Usage: knowledge-graph --db <path> <command> [options]");
  }

  const graph = new KnowledgeGraph(path);
  graph.migrate();
  const { result } = runCommand(graph, args);
  console.log(JSON.stringify(result, null, 2));
}
