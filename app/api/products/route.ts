import { prisma } from "@/lib/prisma";
import { audit, requireUser } from "@/lib/auth";
import { fail, json, money, options, readJson } from "@/lib/http";
import { stockMap } from "@/lib/stock";
import { sanitizeObject, validatePositive } from "@/lib/sanitize";

export const OPTIONS = options;

export async function GET(req: Request) {
  const { error } = await requireUser(req);
  if (error) return error;
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const rows = await prisma.product.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q } },
            { sku: { contains: q } },
            { barcode: { contains: q } },
          ],
        }
      : undefined,
    include: { category: true, uom: true, productUoms: { include: { uom: true } } },
    orderBy: { id: "desc" },
    
  });
  const stocks = await stockMap(rows.map((p) => p.id));
  return json(
    rows.map((p) => ({
      ...p,
      price: money(p.price),
      costPrice: money(p.costPrice),
      stock: stocks.get(p.id) ?? 0,
      productUoms: p.productUoms.map((pu) => ({
        ...pu,
        price: money(pu.price),
      })),
    })),
  );
}

export async function POST(req: Request) {
  const { error, user } = await requireUser(req, ["admin"]);
  if (error) return error;
  const raw = await readJson<{
    sku?: string;
    name?: string;
    barcode?: string | null;
    categoryId?: number | null;
    uomId?: number | null;
    price?: number;
    costPrice?: number;
    minStock?: number;
    initialStock?: number;
    productUoms?: { uomId: number; conversionFactor: number; price: number }[];
  }>(req);
  const b = sanitizeObject(raw); // Sanitize
  if (!b.sku || !b.name || b.price == null) return fail("sku, name, price wajib");
  if (b.costPrice == null) b.costPrice = b.price;
  
  // Validate
  try {
    validatePositive(b.price, 'Harga');
    validatePositive(b.costPrice, 'Harga Modal');
    if (b.minStock != null) validatePositive(b.minStock, 'Min Stock');
    if (b.initialStock != null) validatePositive(b.initialStock, 'Stock Awal');
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Validasi gagal');
  }
  
  const initial = Number(b.initialStock) || 0;
  try {
    const p = await prisma.product.create({
      data: {
        sku: b.sku.trim(),
        name: b.name.trim(),
        barcode: b.barcode?.trim() || null,
        categoryId: b.categoryId ?? null,
        uomId: b.uomId ?? null,
        price: b.price,
        costPrice: b.costPrice,
        minStock: b.minStock ?? 0,
        stock: initial,
        ...(initial > 0 && { stockTx: { create: { qtyChange: initial, refType: "adjust" } } }),
        ...(Array.isArray(b.productUoms) && b.productUoms.length > 0 && {
          productUoms: { create: b.productUoms.map((u) => ({
            uomId: Number(u.uomId),
            conversionFactor: Number(u.conversionFactor || 1),
            price: Number(u.price || 0),
          })) },
        }),
      },
      include: { category: true, uom: true, productUoms: { include: { uom: true } } },
    });
    void audit(user!.id, "create", "product", p.id).catch((error) =>
      console.error("Product audit log failed", error),
    );
    return json({
      ...p,
      price: money(p.price),
      costPrice: money(p.costPrice),
      stock: initial,
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return fail("SKU atau barcode sudah digunakan. Periksa data produk.", 409);
    }
    console.error("Product create failed", error);
    return fail("Produk gagal disimpan. Coba lagi.", 500);
  }
}
