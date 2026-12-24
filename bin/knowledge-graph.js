#!/usr/bin/env node
import { KnowledgeGraph } from "knowledge-graph";
import { runCommand } from "knowledge-graph/cli";

const [flag, path, ...args] = process.argv.slice(2);
if (flag !== "--db" || !path || path.startsWith("--") || !args.length) {
  throw new Error("Usage: knowledge-graph --db <path> <command> [options]");
}

const graph = new KnowledgeGraph(path);
graph.migrate();
const { result } = runCommand(graph, args);
console.log(JSON.stringify(result, null, 2));
