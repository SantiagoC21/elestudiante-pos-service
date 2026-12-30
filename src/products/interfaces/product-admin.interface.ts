import type { StockStatus } from '../../inventory/interfaces/inventory.interface';

export interface ProductAdminItem {
  productId: number;
  productName: string;
  description: string | null;
  categoryId: number;
  categoryName: string;
  costPrice: number;
  basePrice: number;
  isActive: boolean;
  variantsCount: number;
  activeVariantsCount: number;
  totalStock: number;
  createdAt: Date;
}

export interface AdminVariant {
  variantId: number;
  sku: string;
  barCode: string | null;
  size: string | null;
  color: string; // "None" cuando no tiene color
  price: number; // precio efectivo
  priceOverride: number | null; // null = usa el precio base del producto
  minimumStock: number;
  stock: number;
  stockStatus: StockStatus;
  isActive: boolean; // de la variante (el producto puede estar inactivo aparte)
}

export interface ProductDetail extends ProductAdminItem {
  variants: AdminVariant[];
}