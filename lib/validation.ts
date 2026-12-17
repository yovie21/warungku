import { prisma } from './prisma';
import { validatePositive } from './sanitize';

/**
 * Validasi Sale sebelum insert.
 */
export async function validateSale(data: {
  total: number;
  discount: number;
  cashPaid: number;
  changeGiven: number;
  items: Array<{ productId: number; qty: number; unitPrice: number; conversionFactor: number }>;
}): Promise<void> {
  validatePositive(data.total, 'Total');
  validatePositive(data.discount, 'Diskon');
  validatePositive(data.cashPaid, 'Bayar');
  validatePositive(data.changeGiven, 'Kembalian');

  const netTotal = data.total - data.discount;
  const expectedChange = data.cashPaid - netTotal;
  
  if (Math.abs(expectedChange - data.changeGiven) > 0.01) {
    throw new Error(`Kembalian salah: harusnya ${expectedChange.toFixed(2)}`);
  }

  // Cek stock setiap item
  for (const item of data.items) {
    validatePositive(item.qty, 'Qty');
    validatePositive(item.unitPrice, 'Harga');
    
    const product = await prisma.product.findUnique({
      where: { id: item.productId },
    });
    
    if (!product) {
      throw new Error(`Produk ID ${item.productId} tidak ditemukan`);
    }
    
    const qtyNeeded = item.qty * item.conversionFactor;
    if (product.stock < qtyNeeded) {
      throw new Error(`Stock ${product.name} tidak cukup (perlu ${qtyNeeded}, ada ${product.stock})`);
    }
  }
}

/**
 * Validasi PurchaseOrder sebelum insert.
 */
export async function validatePurchaseOrder(data: {
  totalAmount: number;
  paidAmount: number;
}): Promise<void> {
  validatePositive(data.totalAmount, 'Total');
  validatePositive(data.paidAmount, 'Bayar');
  
  if (data.paidAmount > data.totalAmount) {
    throw new Error('Bayar tidak boleh lebih besar dari total');
  }
}


