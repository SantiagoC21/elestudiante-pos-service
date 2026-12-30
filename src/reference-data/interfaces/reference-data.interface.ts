import { CashMovementType } from '../../cash-register/entities/cash-movement.entity';

// Método de pago activo. `type` y `shortName` son claves estables para que el
// frontend asigne el color de cada botón (por ejemplo YAPE, PLIN, EFECTIVO).
export interface PaymentMethodItem {
  id: number;
  type: string;
  shortName: string;
  name: string;
  isCash: boolean;
}

// Categoría activa de ingresos o gastos de caja.
export interface MovementCategoryItem {
  id: number;
  name: string;
  type: CashMovementType;
}