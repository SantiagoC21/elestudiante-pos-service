export type StockStatus = 'out' | 'low' | 'ok';

export interface InventoryVariant {
  variantId: number;
  sku: string;
  barCode: string | null;
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  size: string | null;
  color: string; // "None" cuando la variante no tiene color
  price: number;
  cost: number | null; // null para quien no es admin
  stock: number;
  minimumStock: number;
  stockStatus: StockStatus;
  stockValue: number | null; // null para quien no es admin
  variantIsActive: boolean;
  productIsActive: boolean;
  isActive: boolean;
}

export interface InventorySummary {
  variantsCount: number;
  totalUnits: number;
  outCount: number;
  lowCount: number;
  stockValue: number | null; // null para quien no es admin
}

export interface InventoryMovementItem {
  movementId: number;
  variantId: number;
  sku: string;
  productName: string;
  size: string | null;
  color: string;
  type: 'purchase' | 'sale' | 'return' | 'adjustment';
  quantity: number; // con signo
  unitCost: number | null;
  description: string;
  saleId: number | null;
  movementDate: Date;
  createdBy: number;
  createdByName: string;
  balanceAfter: number;
}