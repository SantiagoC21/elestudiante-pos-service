export interface SellableVariant {
  variantId: number;
  sku: string;
  barCode: string | null;
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  size: string | null;
  color: string; // "None" cuando la variante no tiene color
  price: number; // precio efectivo (override o base)
  stock: number;
  minimumStock: number;
  isActive: boolean;
}

export interface ProductCategoryItem {
  id: number;
  name: string;
  description: string | null;
}