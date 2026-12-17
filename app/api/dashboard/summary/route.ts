import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { json, money, options } from "@/lib/http";

export const OPTIONS = options;

export async function GET(req: Request) {
  const { error } = await requireUser(req);
  if (error) return error;

  const now = new Date();
  const jakartaDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [year, month, day] = jakartaDate.split("-").map(Number);
  const startOfTodayWib = new Date(Date.UTC(year, month - 1, day) - 7 * 60 * 60 * 1000);
  const startOfTomorrowWib = new Date(startOfTodayWib.getTime() + 24 * 60 * 60 * 1000);

  // Omzet hari ini (batas kalender WIB; saleDate disimpan sebagai UTC). 
  const sales = await prisma.sale.findMany({
    where: { saleDate: { gte: startOfTodayWib, lt: startOfTomorrowWib } },
    include: { items: { include: { product: { select: { costPrice: true } } } } },
  });
  const omzetBersih = sales.reduce((sum, s) => sum + money(s.total), 0);
  const omzetKotor = sales.reduce(
    (sum, s) => sum + s.items.reduce((items, item) => items + money(item.unitPrice) * item.qty, 0),
    0,
  );
  const hppEstimasi = sales.reduce(
    (sum, s) => sum + s.items.reduce(
      (items, item) => items + money(item.product.costPrice) * item.qty * item.conversionFactor,
      0,
    ),
    0,
  );
  const labaKotorEstimasi = omzetBersih - hppEstimasi;
  const totalDiskon = sales.reduce(
    (sum, s) => sum + money(s.discount) + s.items.reduce((items, item) => items + money(item.discount), 0),
    0,
  );
  const txCount = sales.length;

  // Stok habis + menipis
  const products = await prisma.product.findMany({ include: { stockTx: true } });
  let habis = 0;
  let menipis = 0;
  products.forEach((p) => {
    const stok = p.stockTx.reduce((sum, tx) => sum + tx.qtyChange, 0);
    if (stok === 0) habis++;
    else if (p.minStock > 0 && stok <= p.minStock) menipis++;
  });

  // Hutang supplier jatuh tempo
  const pos = await prisma.purchaseOrder.findMany({
    where: { status: "received" },
    include: { supplier: true },
  });
  const hutang = pos
    .filter((p) => money(p.totalAmount) > money(p.paidAmount))
    .length;

  return json({
    omzet: omzetBersih,
    omzetBersih,
    omzetKotor,
    totalDiskon,
    hppEstimasi,
    labaKotorEstimasi,
    txCount,
    habis,
    menipis,
    hutang,
  });
}
