import { CashMovementType } from '../entities/cash-movement.entity';

// Una fila de la vista v_cash_movements_detail.
export interface CashMovementDetail {
  movementId: number;
  shiftId: number;
  type: CashMovementType;
  amount: number;
  description: string;
  movementDate: Date;
  categoryId: number;
  categoryName: string;
  paymentMethodId: number;
  paymentMethodName: string;
  isCash: boolean;
  isVoided: boolean;
  voidedReason: string | null;
  voidedAt: Date | null;
  createdAt: Date;
}