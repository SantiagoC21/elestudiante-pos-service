import {
  CustomerDocType,
  SaleDocumentType,
} from '../entities/sale-document.entity';
import { SaleStatus } from '../entities/sale.entity';

// Una fila de v_sales_overview, ya en camelCase y con números reales.
export interface SaleOverview {
  saleId: number;
  saleNumber: string;
  saleDate: Date;
  status: SaleStatus;
  description: string | null;
  total: number;
  baseAmount: number; // total sin IGV
  igvAmount: number;
  shiftId: number;
  sellerId: number;
  sellerName: string;
  voidedAt: Date | null;
  voidedBy: number | null;
  voidedByName: string | null;
  voidedReason: string | null;
  linesCount: number;
  unitsCount: number;
  paymentMethods: string | null; // por ejemplo "Yape + Efectivo"
  documentType: SaleDocumentType | null;
  documentNumber: string | null; // por ejemplo "B001-00000001"
  customerDocType: CustomerDocType | null;
  customerDoc: string | null;
  customerName: string | null;
}

// Una fila de v_sale_lines (sin costo).
export interface SaleLineItem {
  detailId: number;
  detailNum: number;
  variantId: number;
  sku: string;
  productName: string;
  size: string | null;
  color: string; // 'None' cuando la base trae NULL
  quantity: number;
  unitPrice: number;
  amount: number;
  status: 'active' | 'voided';
}

// Una fila de v_sale_payments.
export interface SalePaymentItem {
  paymentId: number;
  methodId: number;
  methodName: string;
  isCash: boolean;
  amount: number;
  status: 'paid' | 'voided';
  paymentDate: Date;
}

// Ficha completa de una venta: la que sirve para el ticket y el detalle.
export interface SaleFull extends SaleOverview {
  lines: SaleLineItem[];
  payments: SalePaymentItem[];
}