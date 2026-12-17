ALTER TABLE `sales` ADD COLUMN `idempotency_key` VARCHAR(64) NULL;
ALTER TABLE `sales` ADD COLUMN `payload_hash` CHAR(64) NULL;
CREATE UNIQUE INDEX `sales_idempotency_key_key` ON `sales`(`idempotency_key`);
