export interface SalesSummaryByMethod {
  methodId: number;
  methodName: string;
  amount: number;
}

export interface SalesSummary {
  /** Suma de las ventas completadas (las anuladas no cuentan). */
  total: number;
  completedCount: number;
  voidedCount: number;
  byMethod: SalesSummaryByMethod[];
}