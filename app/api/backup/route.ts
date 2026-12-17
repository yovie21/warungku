import { requireUser, audit } from "@/lib/auth";
import { options } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const OPTIONS = options;

function money(n: number) {
  return Math.round(n * 100) / 100;
}

export async function GET(req: Request) {
  const { error, user } = await requireUser(req, ["admin"]);
  if (error) return error;

  const data = {
    exportedAt: new Date().toISOString(),
    schema: {
      categories: await prisma.category.findMany(),
      uoms: await prisma.uom.findMany(),
      products: await prisma.product.findMany(),
      productUoms: await prisma.productUom.findMany(),
      suppliers: await prisma.supplier.findMany(),
      purchaseOrders: await prisma.purchaseOrder.findMany({
        include: { items: true },
      }),
      promos: await prisma.promo.findMany({ include: { product: true } }),
      stockTx: await prisma.stockTx.findMany(),
      sales: await prisma.sale.findMany({
        include: { items: true, user: { select: { id: true, username: true } } },
      }),
      supplierReturns: await prisma.supplierReturn.findMany(),
      cashReconciles: await prisma.cashReconcile.findMany({
        include: { user: { select: { id: true, username: true } } },
      }),
      auditLogs: await prisma.auditLog.findMany({
        include: { user: { select: { id: true, username: true } } },
      }),
    },
  };

  // Remove user passwords/hashes from any nested payloads
  for (const key of Object.keys(data.schema) as (keyof typeof data.schema)[]) {
    if (Array.isArray(data.schema[key])) {
      for (const row of data.schema[key] as any[]) {
        if (row && typeof row === "object" && "passwordHash" in row) {
          delete row.passwordHash;
        }
      }
    }
  }

  await audit(user!.id, "create", "backup", undefined);

  const body = JSON.stringify(data, null, 2);
  const filename = `warungku-backup-${new Date().toISOString().slice(0, 10)}.json`;
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
