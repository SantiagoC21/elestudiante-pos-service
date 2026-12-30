import { CashShiftStatus } from '../entities/cash-shift.entity';

// Una fila de la vista v_shift_overview, ya en camelCase y con números reales.
export interface ShiftOverview {
  shiftId: number;
  userId: number;
  userName: string;
  status: CashShiftStatus;
  openedAt: Date;
  closedAt: Date | null;
  openingAmount: number;
  cashSales: number;
  cashIncome: number;
  cashExpense: number;
  expectedCash: number; // efectivo que debería haber ahora mismo (expected_calc)
  expectedAmount: number | null; // foto guardada al cerrar
  countedAmount: number | null;
  difference: number | null;
  description: string | null;
  salesCount: number;
  totalCollected: number; // cobrado por todos los métodos
}

// Una fila de la vista v_shift_payment_totals.
export interface ShiftPaymentTotal {
  paymentMethodId: number;
  methodName: string;
  isCash: boolean;
  total: number;
  paymentsCount: number;
}

// Ficha completa de un turno: resumen + desglose por método de pago.
export interface ShiftDetail extends ShiftOverview {
  paymentTotals: ShiftPaymentTotal[];
}