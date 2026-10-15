import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Row = [string, string, string, number, number];
// sku, name, uom, price(harga jual), stockAwal
// harga normal tidak dibaca ulang dari kertas (tulisan blur) — cost lama dipertahankan

const DRY: Row[] = [
  ["352419", "NABATI WAFER RICHOCO 122GR (2+1)", "PCS", 18000, 24],
  ["827024", "ROSE TEPUNG BERAS 500GR/1PCK", "PCK", 10000, 40],
  ["343062", "SANIA TEPUNG TERIGU 10/1KG/PCS", "PCS", 11000, 20],
  ["002212", "MOMOGI FUN SNACK 20/BAG", "PCS", 15000, 40],
  ["160672", "RIZKY MINYAK GORENG BTL 12/850ML/PCS", "PCS", 18000, 48],
  ["196924", "PSM GULA PASIR PREMIUM 20/1KG/PCK", "PCS", 19000, 20],
  ["358087", "KAPAL API SPECIAL 20X6GR/BAG", "BAG", 20000, 5],
  ["005443", "HEMART MINYAK GORENG BTL 900ML", "BTL", 21000, 24],
  ["056235", "GANDARIA KECAPMNS POUCH 550ML", "PCS", 22000, 12],
  ["375205", "KAPAL API KOPI SPC 150GR/PCS", "PCS", 23000, 5],
  ["223404", "RJ SAKTI BERAS C4 SUPER 2,5KG", "PCK", 42000, 9],
  ["083113", "SUNCO MINYAK GORENG REFIL 6/2LT", "PCS", 48000, 24],
];

const NON: Row[] = [
  ["002001", "NUVO CAIR BTL HIJAU PUMP 550ML", "PCS", 38000, 18],
  ["006035", "SUNLIGHT LIME D4C WKB 2X610GR", "BND", 17000, 36],
  ["008739", "NUVO F LQS HYGIEN PRT PCH 800G", "PCS", 34000, 36],
  ["003093", "GENTLE GEN M B SCH 8X80ML/BND", "BND", 11000, 40],
  ["003747", "GENTLE GEN SCH P G 8X80ML/BND", "BND", 11000, 40],
  ["006033", "RINSO PERF ESSENSE LIQ 2X700ML", "BND", 26000, 12],
  ["006034", "RINSO ROSE FRESH LIQ 2X700ML", "BND", 26000, 12],
  ["004756", "GAPOKTAN BERAS PULEN 5KG/PCK", "PCK", 73000, 5],
  ["351297", "BSS BERAS C4 1 KG/PCK", "PCK", 18000, 20],
  ["305690", "RAJAWALI SAKTI BRS C4 SPR 3KG", "PCK", 50000, 5],
  ["165010", "SUNLIGHT LIME REF 100GR/PCS", "PCS", 3000, 72],
  ["427816", "MONTIS BOGOF 2X200'S/PCK", "PCK", 13000, 30],
  ["283557", "SOKLIN LIQ DET SOFT PINK 675GR", "PCS", 14000, 17],
  ["144155", "SOKLIN SOFTERG PINK 650GR/PCS", "PCS", 17000, 12],
  ["720749", "SOSOFT LIQ ROSE&WTERLILY 700ML", "PCS", 17000, 18],
  ["003958", "SUNLIGHT LIME D4C PCH 610GR/PCS", "PCS", 9000, 36],
  ["250176", "SUNLIGHT LIME REF 24/260GR/PCS", "PCS", 5000, 24],
  ["853003", "SUNLIGHT LIME REF 375GR/PCS", "PCS", 7000, 24],
  ["333956", "SUNSILK CLOSSY BLACK 12X10GR", "BND", 11000, 6],
  ["129181", "ZINC REFRES HIJAU COOL 12X10ML", "BND", 6000, 24],
  ["009018", "SOKLIN ANT BACT BND 675GR X2", "BND", 23500, 25000],
  ["009020", "SOKLIN VIOLET BND 675GR X2", "BND", 23500, 25000],
  ["8992388145812", "NU GREENTE BERRY", "PCS", 8000, 24],
  ["8992388101023", "NU GREEN HONEY", "PCS", 8000, 24],
];

const FRESH: Row[] = [
  ["941486", "TELUR AYAM RAS/NEGRI CURAH /KG", "KG", 13000, 20],
  ["407561", "KANZLER SINGLES KEJU 65GR", "PCS", 9000, 12],
  ["407579", "KANZLER SINGLES MINI 65GR/PCS", "PCS", 9000, 12],
  ["407553", "KANZLER SINGLES ORIGINAL 65GR", "PCS", 9000, 12],
  ["340563", "CRYSTALINE AIR MNRL 600ML/PCS", "PCS", 3000, 48],
];

async function uomId(symbol: string, cache: Map<string, number>) {
  const hit = cache.get(symbol);
  if (hit) return hit;
  const found = await prisma.uom.findFirst({ where: { symbol } });
  if (found) {
    cache.set(symbol, found.id);
    return found.id;
  }
  const created = await prisma.uom.create({ data: { name: symbol, symbol } });
  cache.set(symbol, created.id);
  return created.id;
}

async function catId(name: string, cache: Map<string, number>) {
  const hit = cache.get(name);
  if (hit) return hit;
  const found = await prisma.category.findFirst({ where: { name } });
  if (found) {
    cache.set(name, found.id);
    return found.id;
  }
  const created = await prisma.category.create({ data: { name } });
  cache.set(name, created.id);
  return created.id;
}

async function upsert(divisi: string, rows: Row[], cats: Map<string, number>, uoms: Map<string, number>) {
  const categoryId = await catId(divisi, cats);
  let created = 0;
  let updated = 0;
  for (const [sku, name, uom, price, stock] of rows) {
    const uomId_ = await uomId(uom, uoms);
    const existing = await prisma.product.findUnique({ where: { sku } });
    if (!existing) {
      const p = await prisma.product.create({
        data: {
          sku,
          barcode: sku,
          name,
          category: { connect: { id: categoryId } },
          uom: { connect: { id: uomId_ } },
          price,
          costPrice: price,
          minStock: 5,
        },
      });
      if (stock > 0) {
        await prisma.stockTx.create({
          data: { productId: p.id, qtyChange: stock, refType: "adjust" },
        });
      }
      created++;
      continue;
    }
    await prisma.product.update({
      where: { id: existing.id },
      data: {
        name,
        category: { connect: { id: categoryId } },
        uom: { connect: { id: uomId_ } },
        price,
      },
    });
    const txs = await prisma.stockTx.findMany({ where: { productId: existing.id }, select: { qtyChange: true } });
    const onHand = txs.reduce((s, t) => s + t.qtyChange, 0);
    const delta = stock - onHand;
    if (delta !== 0) {
      await prisma.stockTx.create({
        data: { productId: existing.id, qtyChange: delta, refType: "adjust" },
      });
    }
    updated++;
  }
  return { created, updated };
}

async function main() {
  const all = [...DRY, ...NON, ...FRESH];
  const skus = all.map((r) => r[0]);
  const dup = skus.filter((s, i) => skus.indexOf(s) !== i);
  if (dup.length) throw new Error("SKU dobel: " + [...new Set(dup)].join(", "));

  const cats = new Map<string, number>();
  const uoms = new Map<string, number>();
  const dry = await upsert("DRY FOOD", DRY, cats, uoms);
  const non = await upsert("NON FOOD", NON, cats, uoms);
  const fresh = await upsert("FRESH FOOD", FRESH, cats, uoms);
  const products = await prisma.product.count();
  console.log(JSON.stringify({ dry, non, fresh, products, touched: all.length }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
