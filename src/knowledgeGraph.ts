import Database from "better-sqlite3";
import { asc, eq, getTableColumns, sql } from "drizzle-orm";
import { BetterSQLiteSession, drizzle } from "drizzle-orm/better-sqlite3";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { fileURLToPath } from "node:url";
import { type InsertSource, schema, type Source, type SourceOwner } from "./schema.js";

const { entities, topics, revisions, sources } = schema;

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
    const config = {
      migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)),
      migrationsTable: "knowledge_graph_migrations",
    };
    const migrations = readMigrationFiles(config);
    // If history was lost, let Drizzle record 0001 without repeating its ALTERs.
    const upgraded = this._db.get(sql`
      SELECT 1 FROM pragma_table_info('topics') WHERE name = 'current_revision_id'
        AND EXISTS (SELECT 1 FROM pragma_table_info('revisions') WHERE name = 'conclusion')
        AND NOT EXISTS (SELECT 1 FROM pragma_table_info('topics') WHERE name = 'conclusion')
    `);
    if (upgraded) migrations[1].sql = [];

    const dialect = new SQLiteSyncDialect();
    const session = new BetterSQLiteSession(this._db.$client, dialect, undefined);
    dialect.migrate(migrations, session, config);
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
    const topic = this._db
      .insert(topics)
      .values({ entityId, name, createdAt: now, updatedAt: now })
      .returning()
      .get();
    return { ...topic, conclusion: null };
  }

  private selectTopics() {
    return this._db
      .select({ ...getTableColumns(topics), conclusion: revisions.conclusion })
      .from(topics)
      .leftJoin(revisions, eq(topics.currentRevisionId, revisions.id));
  }

  getTopics(entityId: number) {
    return this.selectTopics().where(eq(topics.entityId, entityId)).orderBy(asc(topics.id)).all();
  }

  getTopic(id: number) {
    return this.selectTopics().where(eq(topics.id, id)).get();
  }

  addSource(source: InsertSource) {
    return this._db.insert(sources).values(source).returning().get();
  }

  getSources({ entityId, topicId, revisionId }: SourceOwner) {
    const query = this._db.select().from(sources).orderBy(asc(sources.kind), asc(sources.id));
    if (entityId !== undefined) return query.where(eq(sources.entityId, entityId)).all();
    if (topicId !== undefined) return query.where(eq(sources.topicId, topicId)).all();
    return query.where(eq(sources.revisionId, revisionId)).all();
  }

  addRevision(update: {
    topicId: number;
    content: string;
    conclusion: string;
    sources?: Pick<Source, "kind" | "locator">[];
  }) {
    if (typeof update.conclusion !== "string")
      throw new TypeError("A revision requires a conclusion");

    return this._db.transaction((tx) => {
      const topic = tx
        .select({ currentRevisionId: topics.currentRevisionId })
        .from(topics)
        .where(eq(topics.id, update.topicId))
        .get();
      const now = new Date().toISOString();
      const revision = tx
        .insert(revisions)
        .values({
          topicId: update.topicId,
          content: update.content,
          conclusion: update.conclusion,
          previousRevisionId: topic?.currentRevisionId,
          createdAt: now,
        })
        .returning()
        .get();

      if (update.sources?.length) {
        tx.insert(sources)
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
        .set({ currentRevisionId: revision.id, updatedAt: now })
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
    const revisionSources = this._db
      .select({
        revisionId: sources.revisionId,
        kind: sources.kind,
        locator: sources.locator,
      })
      .from(sources)
      .innerJoin(revisions, eq(sources.revisionId, revisions.id))
      .where(eq(revisions.topicId, topicId))
      .orderBy(asc(sources.kind), asc(sources.id))
      .all();

    return history.map((revision) => ({
      ...revision,
      sources: revisionSources
        .filter((source) => source.revisionId === revision.id)
        .map(({ kind, locator }) => ({ kind, locator })),
    }));
  }
}
