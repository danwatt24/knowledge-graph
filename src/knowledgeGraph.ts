import Database from "better-sqlite3";
import { asc, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { fileURLToPath } from "node:url";
import { schema } from "./schema.js";

const { entities, topics, revisions, revisionSources } = schema;

export class KnowledgeGraph {
  private readonly _db;

  constructor(dbPath: string) {
    const sqlite = new Database(dbPath);
    sqlite.pragma("foreign_keys = ON");
    this._db = drizzle(sqlite, { schema });
  }

  migrate(): boolean {
    // Drizzle inserts a history row for each applied migration, including schema-only changes.
    const changes = () =>
      this._db.get<{ count: number }>(sql`SELECT total_changes() AS count`).count;
    const before = changes();
    migrate(this._db, {
      migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)),
      migrationsTable: "knowledge_graph_migrations",
    });
    return changes() > before;
  }

  async backup(destination: string) {
    await this._db.$client.backup(destination);
  }

  createEntity(name: string) {
    const now = new Date().toISOString();
    return this._db
      .insert(entities)
      .values({ name, createdAt: now, updatedAt: now })
      .returning()
      .get();
  }

  getEntities() {
    return this._db.select().from(entities).orderBy(asc(entities.id)).all();
  }

  createTopic(entityId: number, name: string) {
    const now = new Date().toISOString();
    return this._db
      .insert(topics)
      .values({ entityId, name, createdAt: now, updatedAt: now })
      .returning()
      .get();
  }

  getTopics(entityId: number) {
    return this._db
      .select()
      .from(topics)
      .where(eq(topics.entityId, entityId))
      .orderBy(asc(topics.id))
      .all();
  }

  getTopic(id: number) {
    return this._db.select().from(topics).where(eq(topics.id, id)).get();
  }

  addRevision(update: {
    topicId: number;
    content: string;
    conclusion: string;
    sources?: { kind: string; locator: unknown }[];
  }) {
    return this._db.transaction((tx) => {
      const previous = tx
        .select({ id: revisions.id })
        .from(revisions)
        .where(eq(revisions.topicId, update.topicId))
        .orderBy(desc(revisions.id))
        .get();
      const now = new Date().toISOString();
      const revision = tx
        .insert(revisions)
        .values({
          topicId: update.topicId,
          content: update.content,
          previousRevisionId: previous?.id,
          createdAt: now,
        })
        .returning()
        .get();

      if (update.sources?.length) {
        tx.insert(revisionSources)
          .values(
            update.sources.map((source) => ({
              revisionId: revision.id,
              kind: source.kind,
              locator: source.locator,
            })),
          )
          .run();
      }

      tx.update(topics)
        .set({ conclusion: update.conclusion, updatedAt: now })
        .where(eq(topics.id, update.topicId))
        .run();
      return revision;
    });
  }

  getRevisions(topicId: number) {
    const history = this._db
      .select()
      .from(revisions)
      .where(eq(revisions.topicId, topicId))
      .orderBy(asc(revisions.id))
      .all();
    const sources = this._db
      .select({
        revisionId: revisionSources.revisionId,
        kind: revisionSources.kind,
        locator: revisionSources.locator,
      })
      .from(revisionSources)
      .innerJoin(revisions, eq(revisionSources.revisionId, revisions.id))
      .where(eq(revisions.topicId, topicId))
      .orderBy(asc(revisionSources.kind))
      .all();

    return history.map((revision) => ({
      ...revision,
      sources: sources
        .filter((source) => source.revisionId === revision.id)
        .map(({ kind, locator }) => ({ kind, locator })),
    }));
  }
}
