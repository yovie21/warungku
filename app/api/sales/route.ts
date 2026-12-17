import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { audit, requireUser } from "@/lib/auth";
import { fail, json, money, options, readJson } from "@/lib/http";
import { nextInvoiceNo } from "@/lib/invoice";
import { lockStock } from "@/lib/stock";
import { sanitizeObject, validatePositive } from "@/lib/sanitize";

export const OPTIONS = options;

type ItemIn = { productId: number; qty: number; unitPrice?: number; discount?: number; conversionFactor?: number; uomSymbol?: string };
type SaleWithItems = Prisma.SaleGetPayload<{ include: { items: true } }>;

function saleResponse(sale: SaleWithItems) {
  return {
    ...sale,
    total: money(sale.total),
    discount: money(sale.discount),
    cashPaid: money(sale.cashPaid),
    changeGiven: money(sale.changeGiven),
    items: sale.items.map((item) => ({ ...item, unitPrice: money(item.unitPrice), discount: money(item.discount) })),
  };
}

export async function GET(req: Request) {
  const { error } = await requireUser(req, ["admin", "kasir"]);
  if (error) return error;
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const rows = await prisma.sale.findMany({
    where: {
      saleDate: {
        gte: from ? new Date(from) : undefined,
        lte: to ? new Date(to) : undefined,
      },
    },
    include: { items: true, user: { select: { id: true, username: true } } },
    orderBy: { id: "desc" },
    take: 200,
  });
  return json(
    rows.map((s) => ({
      ...s,
      total: money(s.total),
      discount: money(s.discount),
      cashPaid: money(s.cashPaid),
      changeGiven: money(s.changeGiven),
      items: s.items.map((i) => ({ ...i, unitPrice: money(i.unitPrice), discount: money(i.discount) })),
    })),
  );
}

export async function POST(req: Request) {
  const { error, user } = await requireUser(req, ["kasir", "admin"]);
  if (error) return error;
  const idempotencyKey = req.headers.get("Idempotency-Key")?.trim();
  if (!idempotencyKey || idempotencyKey.length > 64) return fail("Idempotency-Key wajib");
  const methods = ["tunai", "qris", "transfer", "debit"] as const;
  type Pay = (typeof methods)[number];
  const raw = await readJson<{ items?: ItemIn[]; discount?: number; cashPaid?: number; paymentMethod?: string }>(req);
  const b = sanitizeObject(raw); // Sanitize input
  const items = (b.items ?? []).filter((i) => i.productId && i.qty > 0);
  if (items.length === 0) return fail("items wajib");

  const products = await prisma.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
  const byId = new Map(products.map((p) => [p.id, p]));

  let subtotal = 0;
  const need = new Map<number, number>();
  const prepared: { productId: number; qty: number; unitPrice: number; discount: number; baseQty: number; uomSymbol: string | null; conversionFactor: number }[] = [];
  for (const it of items) {
    const p = byId.get(it.productId);
    if (!p) return fail(`Produk ${it.productId} tidak ada`);
    const factor = it.conversionFactor ?? 1;
    const baseQtyNeeded = it.qty * factor;
    need.set(p.id, (need.get(p.id) ?? 0) + baseQtyNeeded);
    const unit = it.unitPrice ?? money(p.price);
    const disc = it.discount ?? 0;
    subtotal += unit * it.qty - disc;
    prepared.push({
      productId: p.id,
      qty: it.qty,
      unitPrice: unit,
      discount: disc,
      baseQty: baseQtyNeeded,
      uomSymbol: it.uomSymbol ?? null,
      conversionFactor: factor,
    });
  }

  const discount = b.discount ?? 0;
  const total = Math.max(0, subtotal - discount);
  
  // Validate input
  try {
    validatePositive(discount, 'Diskon');
    validatePositive(total, 'Total');
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Validasi gagal');
  }
  
  const method: Pay = methods.includes(b.paymentMethod as Pay) ? (b.paymentMethod as Pay) : "tunai";
  const cashPaid = method === "tunai" ? (b.cashPaid ?? total) : total;
  if (method === "tunai" && cashPaid < total) return fail("Uang kurang");
  const changeGiven = method === "tunai" ? cashPaid - total : 0;
  const payloadHash = createHash("sha256").update(JSON.stringify({
    userId: user!.id,
    items: prepared.map(({ productId, qty, unitPrice, discount, conversionFactor, uomSymbol }) => ({ productId, qty, unitPrice, discount, conversionFactor, uomSymbol })),
    discount,
    cashPaid,
    paymentMethod: method,
  })).digest("hex");

  let sale;
  try {
    sale = await prisma.$transaction(async (tx) => {
      await lockStock(tx, [...need.keys()]);
      const existing = await tx.sale.findUnique({ where: { idempotencyKey }, include: { items: true } });
      if (existing) {
        if (existing.userId !== user!.id || existing.payloadHash !== payloadHash) {
          throw new Error("IDEMPOTENCY_KEY_REUSED");
        }
        return existing;
      }
      const ledgerStock = await lockStock(tx, [...need.keys()]);
      for (const [productId, baseQty] of need) {
        if ((ledgerStock.get(productId) ?? 0) < baseQty) throw new Error("STOCK_CHANGED");
      }

      const invoiceNo = await nextInvoiceNo(tx);
      const s = await tx.sale.create({
        data: {
          invoiceNo,
          idempotencyKey,
          payloadHash,
          userId: user!.id,
          total,
          discount,
          cashPaid,
          changeGiven,
          paymentMethod: method,
          items: {
            create: prepared.map((p) => ({
              productId: p.productId,
              qty: p.qty,
              unitPrice: p.unitPrice,
              discount: p.discount,
              uomSymbol: p.uomSymbol,
              conversionFactor: p.conversionFactor,
            })),
          },
        },
        include: { items: true },
      });
      await tx.stockTx.createMany({
        data: prepared.map((it) => ({
          productId: it.productId,
          qtyChange: -it.baseQty,
          refType: 'sale',
          refId: s.id,
        })),
      });
      for (const [productId, baseQty] of need) {
        await tx.product.update({
          where: { id: productId },
          data: { stock: (ledgerStock.get(productId) ?? 0) - baseQty },
        });
      }
      return s;
    }, { timeout: 20000 });
  } catch (e) {
    if (e instanceof Error && e.message === "STOCK_CHANGED") {
      return fail("Stok berubah atau tidak mencukupi. Muat ulang produk lalu coba lagi.");
    }
    if (e instanceof Error && e.message === "IDEMPOTENCY_KEY_REUSED") {
      return fail("Idempotency-Key sudah dipakai untuk transaksi berbeda", 409);
    }
    if (e && typeof e === "object" && "code" in e && e.code === "P2002") {
      const duplicate = await prisma.sale.findUnique({ where: { idempotencyKey }, include: { items: true } });
      if (duplicate?.userId === user!.id && duplicate.payloadHash === payloadHash) return json(saleResponse(duplicate));
      if (duplicate) return fail("Idempotency-Key sudah dipakai untuk transaksi berbeda", 409);
    }
    throw e;
  }
  void audit(user!.id, "create", "sale", sale.id).catch((error) =>
    console.error("Sale audit log failed", error),
  );
  return json(saleResponse(sale));
}
