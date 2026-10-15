# Security Features

## 1. Rate Limiting

**Login endpoint** dilindungi rate limit:
- **Limit:** 5 percobaan per IP per 15 menit
- **Response:** HTTP 429 saat limit tercapai
- **Implementation:** In-memory store (`lib/rate-limit.ts`)

**Production:** Ganti ke Redis/Upstash untuk multi-instance support.

```typescript
// Contoh pakai rate limit di endpoint lain
import { rateLimit, getClientIP } from '@/lib/rate-limit';

const ip = getClientIP(req);
const limit = rateLimit(ip, 10, 60000); // 10x per menit
if (!limit.allowed) {
  return fail('Too many requests', 429);
}
```

---

## 2. Role-Based Access Control (RBAC)

**Roles:**
- `admin` — akses semua endpoint
- `kasir` — sales, products, cash reconcile
- `gudang` — products, purchase orders, stock

**Middleware:** `requireUser(req, roles?)`

```typescript
import { requireUser } from '@/lib/auth';

// Semua role bisa akses (hanya butuh auth)
const { error, user } = await requireUser(req);
if (error) return error;

// Hanya admin
const { error, user } = await requireUser(req, ['admin']);
if (error) return error;

// Admin atau kasir
const { error, user } = await requireUser(req, ['admin', 'kasir']);
if (error) return error;
```

**Endpoint mapping:**

| Endpoint | GET | POST/PUT | DELETE |
|----------|-----|----------|--------|
| `/api/users` | admin | admin | admin |
| `/api/products` | any | admin/gudang | admin |
| `/api/sales` | admin/kasir | admin/kasir | admin |
| `/api/purchase_orders` | admin/gudang | admin/gudang | admin |
| `/api/cash/reconcile` | admin/kasir | admin/kasir | - |
| `/api/suppliers` | admin/gudang | admin/gudang | admin |
| `/api/categories` | any | admin | admin |
| `/api/uoms` | any | admin | admin |
| `/api/promos` | any | admin | admin |
| `/api/audit` | admin | - | - |
| `/api/reports/*` | admin | - | - |
| `/api/analytics/*` | admin | - | - |

---

## 3. JWT Authentication

**Access token expire:** 7 hari (config di `lib/auth.ts`)
**Refresh token expire:** 7 hari (disimpan di DB, bisa di-revoke)

**Access Token Payload:**
```json
{
  "sub": "1",
  "username": "admin",
  "role": "admin",
  "iat": 1234567890,
  "exp": 1235172690
}
```

**Secret:** `JWT_SECRET` env var (default: `warungku-dev-only-change-me`)

**Refresh Token Flow:**
1. Login → dapat `token` (access) + `refreshToken`
2. Access token expire → POST `/api/auth/refresh` dengan `refreshToken`
3. Server cek DB → return access token baru
4. Logout → DELETE `/api/auth/refresh` dengan `refreshToken` (revoke)

**Endpoints:**
- `POST /api/auth/login` → `{ token, refreshToken, user }`
- `POST /api/auth/refresh` → `{ accessToken }`
- `DELETE /api/auth/refresh` → revoke (logout)

---

## 4. Password Hashing

**Algorithm:** bcrypt (cost factor 10)

```typescript
import { hashPassword, checkPassword } from '@/lib/auth';

const hash = await hashPassword('password123');
const ok = await checkPassword('password123', hash);
```

---

## 5. Audit Log

Semua operasi create/update/delete dicatat di `audit_logs`:

```typescript
import { audit } from '@/lib/auth';

await audit(user.id, 'create', 'product', productId);
await audit(user.id, 'delete', 'sale', saleId);
```

**Field:** `userId`, `action`, `entity`, `entityId`, `createdAt`

**⚠️ Tidak auto-apply** — harus manual panggil di setiap route.

---

## TODO (Production Checklist)

- [x] Rate limit login (in-memory, production pakai Redis)
- [x] RBAC middleware (requireUser dengan role check)
- [x] Refresh token + revocation
- [x] DB constraint: Product.stock field (denormalized)
- [x] Validation helper: stock negatif, cashPaid/changeGiven
- [ ] Rate limit pakai Redis/Upstash (scaling multi-instance)
- [ ] Auto-audit middleware (track semua POST/PUT/DELETE tanpa manual audit())
- [ ] Audit log simpan `oldValue`/`newValue` (sekarang cuma action+entity)
- [ ] Apply sanitization di semua route (pakai sanitizeObject dari lib/sanitize)
- [ ] Apply validation di route sales/purchase (pakai validateSale/validatePurchaseOrder)
- [ ] HTTPS only (Vercel auto-enable)
- [ ] CORS policy ketat (whitelist domain Flutter app)
- [ ] JWT secret rotation strategy
- [ ] Password complexity requirement (min 8 char, 1 upper, 1 number)
- [ ] Session timeout (force re-login setelah 1 jam idle)
- [ ] Migrate DB: `npx prisma migrate deploy` (apply refresh_tokens + stock column)
