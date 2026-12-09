CREATE TABLE `product_recommendation_dirty` (
	`product_id` integer PRIMARY KEY NOT NULL,
	`reason` text,
	`requested_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `product_recommendation_dirty_requested_idx` ON `product_recommendation_dirty` (`requested_at`);--> statement-breakpoint
CREATE TABLE `product_recommendations` (
	`source_product_id` integer NOT NULL,
	`recommended_product_id` integer NOT NULL,
	`similarity_score` integer NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`generated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`source_product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recommended_product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `product_recommendations_unique` ON `product_recommendations` (`source_product_id`,`recommended_product_id`);--> statement-breakpoint
CREATE INDEX `product_recommendations_source_idx` ON `product_recommendations` (`source_product_id`,`position`);--> statement-breakpoint
CREATE INDEX `product_recommendations_recommended_idx` ON `product_recommendations` (`recommended_product_id`);--> statement-breakpoint
CREATE INDEX `product_recommendations_generated_idx` ON `product_recommendations` (`generated_at`);