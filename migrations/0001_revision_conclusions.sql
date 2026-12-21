ALTER TABLE `revisions` ADD `conclusion` text;
--> statement-breakpoint
ALTER TABLE `topics` ADD `current_revision_id` integer REFERENCES revisions(id);
--> statement-breakpoint
-- A standalone conclusion has no revision to receive it. Leave the old data intact.
CREATE TEMP TRIGGER check_topic_conclusion BEFORE UPDATE OF current_revision_id ON topics
WHEN OLD.conclusion IS NOT NULL AND NEW.current_revision_id IS NULL
BEGIN
  SELECT RAISE(ABORT, 'Cannot migrate a topic conclusion without a revision');
END;
--> statement-breakpoint
-- The old writer selected the greatest revision ID within each topic.
UPDATE topics SET current_revision_id = (
  SELECT max(id) FROM revisions WHERE topic_id = topics.id
);
--> statement-breakpoint
DROP TRIGGER check_topic_conclusion;
--> statement-breakpoint
-- Only the latest conclusion survived in the old schema.
UPDATE revisions SET conclusion = topics.conclusion
FROM topics WHERE revisions.id = topics.current_revision_id;
--> statement-breakpoint
ALTER TABLE `topics` DROP COLUMN `conclusion`;
