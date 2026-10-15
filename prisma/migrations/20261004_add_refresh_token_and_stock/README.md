# Migration: Add Refresh Token & Product Stock

**Date:** 2026-10-04

## Changes

1. **Table `refresh_tokens`:**
   - Store refresh tokens untuk JWT auth
   - Foreign key ke `users` dengan cascade delete
   - Index pada `user_id` dan `expires_at`

2. **Column `products.stock`:**
   - Denormalized stock counter (default 0)
   - Diupdate via `lib/validation.ts` saat sale/purchase
   - `stock_tx` tetap jadi source of truth (audit trail)

## Apply Migration

```bash
# Development (local DB)
npx prisma migrate deploy

# Production (TiDB Cloud)
npx prisma migrate deploy --schema=./prisma/schema.prisma

# Generate Prisma Client
npx prisma generate
```

## Rollback

```sql
DROP TABLE `refresh_tokens`;
ALTER TABLE `products` DROP COLUMN `stock`;
```
