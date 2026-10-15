import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Row = [string, string, string, number, number, number];
// sku, name, uom, cost(harga normal), price(harga jual), stock

const DRY: Row[] = [
  ["005621", "AQUVIVA AIR MINERAL BTL 700ML", "BTL", 1900, 3000, 132],
  ["003170", "ASSALAAM AIR MINERAL 24/600ML/PCS", "PCS", 2100, 3000, 48],
  ["340563", "CRYSTALINE AIR MNRL 600ML/PCS", "PCS", 1773, 3000, 48],
  ["001499", "HEXSOUL AIR MINERAL 600ML/PCS", "PCS", 2457, 3000, 20],
  ["295768", "LE MINERALE AIR MINUM 600ML/PCS", "PCS", 2171, 3000, 72],
  ["005481", "POPMIE MINI RASA MIE GRNG 43GR", "PCS", 3177, 4000, 24],
  ["869505", "INDOMIE AYAM BAWANG 69GR/1 PCS", "PCS", 3017, 4000, 40],
  ["966921", "SEDAAP MIE AYAM BAWANG 70GR/PC", "PCS", 2826, 4000, 40],
  ["869456", "INDOMIE GRG SPC BARU 85GR/1PC", "PCS", 3200, 4000, 200],
  ["966913", "SEDAAP MIE GORENG 91GR/PCS", "PCS", 2975, 4000, 40],
  ["001815", "SEDAAP MIE CUP AYAM NAMPOL", "PCS", 4527, 6000, 24],
  ["307505", "SEDAAP MIE CUP KARI SPC/72GR", "PCS", 4479, 6000, 12],
  ["313031", "SEDAAP CUP SINGA SP LAKSA 86GR", "PCS", 4479, 6000, 12],
  ["869670", "INDOMIE POP MIE AYAM BW 75GR/P", "PCS", 4600, 6000, 24],
  ["869589", "INDOMIE POP MIE BAKSO 75GR/PC", "PCS", 4600, 6000, 24],
  ["000644", "POP MIE RASA SOTO AYAM 24/77GR/PCS", "PCS", 4600, 6000, 24],
  ["352435", "NABATI WAFER RECHESE 122GR/PCS", "PCS", 7172, 9000, 24],
  ["352419", "NABATI WAFER RICHOCO 122GR (2+1)", "PCS", 7172, 9000, 24],
  ["827024", "ROSE TEPUNG BERAS 500GR/1PCK", "PCK", 9520, 10000, 40],
  ["343062", "SANIA TEPUNG TERIGU 10/1KG/PCS", "PCS", 10230, 11000, 20],
  ["002212", "MOMOGI FUN SNACK 20/BAG", "PCS", 13200, 15000, 40],
  ["160672", "RIZKY MINYAK GORENG BTL 12/850ML/PCS", "PCS", 18600, 18000, 48],
  ["196924", "PSM GULA PASIR PREMIUM 20/1KG/PCK", "PCS", 18250, 19000, 20],
  ["358087", "KAPAL API SPECIAL 20X6GR/BAG", "BAG", 19615, 20000, 5],
  ["005443", "HEMART MINYAK GORENG BTL 900ML", "BTL", 20750, 21000, 24],
  ["056235", "GANDARIA KECAPMNS POUCH 550ML", "PCS", 19500, 22000, 12],
  ["375205", "KAPAL API KOPI SPC 150GR/PCS", "PCS", 22430, 23000, 5],
  ["223404", "RJ SAKTI BERAS C4 SUPER 2,5KG", "PCK", 41000, 42000, 9],
  ["083113", "SUNCO MINYAK GORENG REFIL 6/2LT", "PCS", 46500, 48000, 24],
];

// PLU 296732 muncul 2 baris (stok 12 + 10) → digabung 22
const NON: Row[] = [
  ["296732", "DAIA PLUS SOFTERNER VIOLET 72/6X47GR/BND", "BND", 5064, 6000, 22],
  ["880668", "DETTOL A SEPTIC FRESH 60GR/PCS", "PCS", 3624, 4000, 24],
  ["331794", "EKONOMI PENCUCI PRG SEREH 675G", "PCS", 7230, 8000, 24],
  ["004416", "EKONOMI DW NANAS&JN 630GR/PCS", "PCS", 6900, 8000, 24],
  ["363812", "GIV BAR WHT BENGKO 100GRX3/BND", "BND", 10100, 11000, 36],
  ["427478", "JOLLY FACIAL POP UP 90GR/PCS", "PCS", 2836, 4000, 30],
  ["040402", "LIFEBUOY SOAP TTL PROT MRH 70GR/PCS", "PCS", 3100, 4000, 24],
  ["250209", "MOLTO ALL IN ONE BLUE 12X18ML", "BND", 10766, 11000, 10],
  ["142266", "MOLTO ALL IN1 PINK 18ML(BND12)", "BND", 10573, 11000, 10],
  ["988602", "MOLTO PEWANGI PURPLE 765ML/PCS", "PCS", 10403, 11000, 5],
  ["846777", "MOLTO PWG SOFT & FR 765ML/PCS", "PCS", 10403, 11000, 5],
  ["427816", "MONTIS BOGOF 2X200'S/PCK", "PCK", 10900, 12000, 60],
  ["857013", "NUVO CAIR REF BLN 250ML 1PCS", "PCS", 12751, 13000, 13],
  ["004199", "NUVO FAMILY BW BIRU 200ML/PCS", "PCS", 8981, 10000, 10],
  ["004200", "NUVO FAMILY BW MERAH 200ML/PCS", "PCS", 8981, 10000, 10],
  ["853243", "PEPSODENT WHITE 70GR/PCS", "PCS", 4500, 5000, 24],
  ["135279", "RAPIKA REGULER PCH 3X300ML/BND", "BND", 7900, 9000, 24],
  ["283557", "SOKLIN LIQ DET SOFT PINK 675GR", "PCS", 13700, 14000, 17],
  ["144155", "SOKLIN SOFTERG PINK 650GR/PCS", "PCS", 16911, 17000, 12],
  ["720749", "SOSOFT LIQ ROSE&WTERLILY 700ML", "PCS", 16290, 17000, 18],
  ["003958", "SUNLIGHT LIME D4C PCH 610GR/PCS", "PCS", 8250, 9000, 36],
  ["006035", "SUNLIGHT LIME D4C WKB 2X610GR", "BND", 16500, 17000, 24],
  ["250176", "SUNLIGHT LIME REF 24/260GR/PCS", "PCS", 4200, 5000, 24],
  ["853003", "SUNLIGHT LIME REF 375GR/PCS", "PCS", 6778, 7000, 24],
  ["333956", "SUNSILK CLOSSY BLACK 12X10GR", "BND", 10595, 11000, 6],
  ["124181", "ZINC REFRES HIJAU COOL 12X10ML", "BND", 4958, 6000, 24],
];

const FRESH: Row[] = [
  ["969826", "SUNKARA TCA 65 ML /PCS", "PCK", 4300, 5000, 72],
  ["001538", "KANZLER SINGLE GOCHUJANG 48 GR", "PCS", 7900, 9000, 24],
  ["424812", "KANZLER SINGLES HOT 60GR/PCS", "PCS", 7900, 9000, 24],
  ["407561", "KANZLER SINGLES KEJU 65GR", "PCS", 7900, 9000, 12],
  ["407579", "KANZLER SINGLES MINI 65GR/PCS", "PCS", 7900, 9000, 12],
  ["407553", "KANZLER SINGLES ORIGINAL 65GR", "PCS", 7900, 9000, 12],
  ["005272", "CIMORY BITES BLUEBABRY 24/ 120ML/PCS", "PCS", 9500, 10000, 24],
  ["005275", "CIMORY BITES BERRY BLAND 24/120ML/PCS", "PCS", 9500, 10000, 24],
  ["005273", "CIMORY YOGHURT BITES STRAWBERY LYCEE 21/120 GR", "PCS", 9500, 10000, 24],
  ["100884", "CIMORY YOGHURT MANGGO 250ML/PCS", "PCS", 8500, 10000, 24],
  ["100892", "CIMORY YOGHURT STRAWBEERY 250ML/PCS", "PCS", 8500, 10000, 24],
  ["169260", "CIMORY YOGURT BLUEBERRY 250ML/PCS", "PCS", 9000, 10000, 24],
  ["005276", "CIMORY BITES STRAW MANGO 120GR", "PCS", 9500, 10000, 24],
  ["941486", "TELUR AYAM RAS/NEGRI CURAH /KG", "KG", 11000, 12000, 20],
  ["362351", "SASA SANTAN CAIR 200ML/PCS", "PCK", 15500, 15000, 48],
];

async function wipe() {
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.stockTx.deleteMany();
  await prisma.purchaseItem.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.promo.deleteMany();
  await prisma.productUom.deleteMany();
  await prisma.supplierReturn.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
}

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

async function load(divisi: string, rows: Row[], uoms: Map<string, number>) {
  const cat = await prisma.category.create({ data: { name: divisi } });
  for (const [sku, name, uom, cost, price, stock] of rows) {
    const uid = await uomId(uom, uoms);
    const p = await prisma.product.create({
      data: {
        sku,
        barcode: sku,
        name,
        categoryId: cat.id,
        uomId: uid,
        price,
        costPrice: cost,
        minStock: 5,
      },
    });
    if (stock > 0) {
      await prisma.stockTx.create({
        data: { productId: p.id, qtyChange: stock, refType: "adjust" },
      });
    }
  }
  return rows.length;
}

async function main() {
  const skus = [...DRY, ...NON, ...FRESH].map((r) => r[0]);
  const dup = skus.filter((s, i) => skus.indexOf(s) !== i);
  if (dup.length) throw new Error("SKU dobel: " + dup.join(","));

  await wipe();
  const uoms = new Map<string, number>();
  const dry = await load("DRY FOOD", DRY, uoms);
  const non = await load("NON FOOD", NON, uoms);
  const fresh = await load("FRESH FOOD", FRESH, uoms);
  const products = await prisma.product.count();
  const stock = await prisma.stockTx.count();
  console.log(JSON.stringify({ dry, non, fresh, products, stock }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
