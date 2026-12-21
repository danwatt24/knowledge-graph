import { type AnySQLiteColumn, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const entities = sqliteTable("entities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type InsertEntity = typeof entities.$inferInsert;
export type Entity = typeof entities.$inferSelect;

export const topics = sqliteTable("topics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entityId: integer("entity_id")
    .notNull()
    .references(() => entities.id),
  name: text("name").notNull(),
  currentRevisionId: integer("current_revision_id").references((): AnySQLiteColumn => revisions.id),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type InsertTopic = typeof topics.$inferInsert;
export type Topic = typeof topics.$inferSelect & { conclusion: string | null };

export const revisions = sqliteTable("revisions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  topicId: integer("topic_id")
    .notNull()
    .references(() => topics.id),
  content: text("content").notNull(),
  conclusion: text("conclusion"),
  previousRevisionId: integer("previous_revision_id").references(
    (): AnySQLiteColumn => revisions.id,
  ),
  createdAt: text("created_at").notNull(),
});

export type InsertRevision = typeof revisions.$inferInsert & { conclusion: string };
export type Revision = typeof revisions.$inferSelect;

export const revisionSources = sqliteTable(
  "revision_sources",
  {
    revisionId: integer("revision_id")
      .notNull()
      .references(() => revisions.id),
    kind: text("kind").notNull(),
    locator: text("locator", { mode: "json" }).notNull(),
  },
  (table) => [index("revision_sources_revision_kind_idx").on(table.revisionId, table.kind)],
);

export const schema = {
  entities,
  topics,
  revisions,
  revisionSources,
};
