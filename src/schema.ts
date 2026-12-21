import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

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

export const sources = sqliteTable(
  "sources",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    entityId: integer("entity_id").references(() => entities.id),
    topicId: integer("topic_id").references(() => topics.id),
    revisionId: integer("revision_id").references(() => revisions.id),
    kind: text("kind").notNull(),
    locator: text("locator", { mode: "json" }).notNull(),
  },
  (table) => [
    check(
      "sources_one_owner",
      sql`(${table.entityId} IS NOT NULL) + (${table.topicId} IS NOT NULL) + (${table.revisionId} IS NOT NULL) = 1`,
    ),
    index("sources_entity_kind_idx").on(table.entityId, table.kind),
    index("sources_topic_kind_idx").on(table.topicId, table.kind),
    index("sources_revision_kind_idx").on(table.revisionId, table.kind),
  ],
);

export type SourceOwner =
  | { entityId: number; topicId?: never; revisionId?: never }
  | { entityId?: never; topicId: number; revisionId?: never }
  | { entityId?: never; topicId?: never; revisionId: number };
export type Source = typeof sources.$inferSelect;
export type InsertSource = SourceOwner & Pick<Source, "kind" | "locator">;

export const schema = {
  entities,
  topics,
  revisions,
  sources,
};
