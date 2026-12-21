CREATE TABLE IF NOT EXISTS `sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entity_id` integer,
	`topic_id` integer,
	`revision_id` integer,
	`kind` text NOT NULL,
	`locator` text NOT NULL,
	FOREIGN KEY (`entity_id`) REFERENCES `entities`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`revision_id`) REFERENCES `revisions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sources_one_owner" CHECK(("sources"."entity_id" IS NOT NULL) + ("sources"."topic_id" IS NOT NULL) + ("sources"."revision_id" IS NOT NULL) = 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `sources_entity_kind_idx` ON `sources` (`entity_id`,`kind`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `sources_topic_kind_idx` ON `sources` (`topic_id`,`kind`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `sources_revision_kind_idx` ON `sources` (`revision_id`,`kind`);--> statement-breakpoint
INSERT INTO sources (revision_id, kind, locator)
SELECT revision_id, kind, locator FROM revision_sources ORDER BY rowid;
--> statement-breakpoint
DROP TABLE `revision_sources`;
