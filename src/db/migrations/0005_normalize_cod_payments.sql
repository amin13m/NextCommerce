-- Normalize legacy/seeded COD payments.
--
-- Older seed data assigned a random online gateway to every payment, including
-- orders whose payment method is COD. Those rows are not genuine COD payments,
-- so the admin collection action correctly rejected them. Repair the provider
-- only for unambiguous single-payment COD orders; orders with multiple payment
-- attempts are left untouched.
UPDATE `payments`
SET `gateway` = 'cod'
WHERE `gateway` <> 'cod'
  AND `order_id` IN (
    SELECT `o`.`id`
    FROM `orders` `o`
    WHERE `o`.`payment_method` = 'cod'
      AND (
        SELECT COUNT(*)
        FROM `payments` `p2`
        WHERE `p2`.`order_id` = `o`.`id`
      ) = 1
  );
--> statement-breakpoint
-- A COD payment stays pending until the explicit, audited collection action.
-- Clear random legacy/seed statuses that were never collected so they cannot
-- masquerade as an already-collected payment.
UPDATE `payments`
SET `status` = 'pending'
WHERE `gateway` = 'cod'
  AND `collected_at` IS NULL
  AND `status` IN ('success', 'failed')
  AND `order_id` IN (
    SELECT `id`
    FROM `orders`
    WHERE `payment_method` = 'cod'
      AND `status` <> 'canceled'
  );
