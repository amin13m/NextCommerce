ALTER TABLE `addresses` ADD `deleted_at` integer;--> statement-breakpoint
ALTER TABLE `cart_items` ADD `variant_id` integer REFERENCES product_variants(id) ON DELETE cascade;--> statement-breakpoint
ALTER TABLE `orders` ADD `shipping_city` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `shipping_street` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `shipping_postal_code` text;--> statement-breakpoint
ALTER TABLE `users` ADD `phone` text;--> statement-breakpoint
-- Normalize the existing data before the new unique indexes are created.
-- Multiple carts per user are merged into the oldest cart id.
UPDATE `cart_items`
SET `cart_id` = (
  SELECT MIN(`c2`.`id`)
  FROM `carts` `c2`
  WHERE `c2`.`user_id` = (
    SELECT `c1`.`user_id`
    FROM `carts` `c1`
    WHERE `c1`.`id` = `cart_items`.`cart_id`
  )
)
WHERE `cart_id` <> (
  SELECT MIN(`c3`.`id`)
  FROM `carts` `c3`
  WHERE `c3`.`user_id` = (
    SELECT `c4`.`user_id`
    FROM `carts` `c4`
    WHERE `c4`.`id` = `cart_items`.`cart_id`
  )
);--> statement-breakpoint
-- Merge quantities for the same product/variant inside the canonical cart.
UPDATE `cart_items`
SET `quantity` = (
  SELECT SUM(`x`.`quantity`)
  FROM `cart_items` `x`
  WHERE `x`.`cart_id` = `cart_items`.`cart_id`
    AND `x`.`product_id` = `cart_items`.`product_id`
    AND `x`.`variant_id` IS `cart_items`.`variant_id`
)
WHERE `id` IN (
  SELECT MIN(`id`)
  FROM `cart_items`
  GROUP BY `cart_id`, `product_id`, COALESCE(`variant_id`, -1)
);--> statement-breakpoint
DELETE FROM `cart_items`
WHERE `id` NOT IN (
  SELECT MIN(`id`)
  FROM `cart_items`
  GROUP BY `cart_id`, `product_id`, COALESCE(`variant_id`, -1)
);--> statement-breakpoint
DELETE FROM `carts`
WHERE `id` NOT IN (
  SELECT MIN(`id`)
  FROM `carts`
  GROUP BY `user_id`
);--> statement-breakpoint
-- Preserve the address that was used at checkout for existing orders.
UPDATE `orders`
SET `shipping_city` = (
  SELECT `a`.`city` FROM `addresses` `a` WHERE `a`.`id` = `orders`.`address_id`
)
WHERE `shipping_city` IS NULL;--> statement-breakpoint
UPDATE `orders`
SET `shipping_street` = (
  SELECT `a`.`street` FROM `addresses` `a` WHERE `a`.`id` = `orders`.`address_id`
)
WHERE `shipping_street` IS NULL;--> statement-breakpoint
UPDATE `orders`
SET `shipping_postal_code` = (
  SELECT `a`.`postal_code` FROM `addresses` `a` WHERE `a`.`id` = `orders`.`address_id`
)
WHERE `shipping_postal_code` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `cart_items_base_unique` ON `cart_items` (`cart_id`,`product_id`) WHERE "cart_items"."variant_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `cart_items_variant_unique` ON `cart_items` (`cart_id`,`product_id`,`variant_id`) WHERE "cart_items"."variant_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `carts_user_unique` ON `carts` (`user_id`);
