import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const TARGET: Record<string, number> = {
  "352419": 24,
  "827024": 40,
  "343062": 20,
  "002212": 40,
  "160672": 48,
  "196924": 20,
  "358087": 5,
  "005443": 24,
  "056235": 12,
  "375205": 5,
  "223404": 9,
  "083113": 24,
};

async function main() {
  const products = await prisma.product.findMany({
    where: { sku: { in: Object.keys(TARGET) } },
    select: { id: true, sku: true },
  });

  let created = 0;
  for (const p of products) {
    const current = await prisma.stockTx.aggregate({
      where: { productId: p.id },
      _sum: { qtyChange: true },
    });
    const sum = current._sum.qtyChange ?? 0;
    if (sum === TARGET[p.sku]) continue;

    await prisma.stockTx.create({
      data: { productId: p.id, qtyChange: TARGET[p.sku] - sum, refType: "adjust" },
    });
    await prisma.product.update({
      where: { id: p.id },
      data: { stock: TARGET[p.sku] },
    });
    created++;
  }
  console.log({ created, products: products.length });
}

main().finally(() => prisma.$disconnect());
