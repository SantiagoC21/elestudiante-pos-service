import { IsIn, IsOptional } from 'class-validator';
import * as cashMovementEntity from '../../cash-register/entities/cash-movement.entity';

export class MovementCategoriesQueryDto {
  // Opcional: sin él devuelve ingresos y gastos.
  @IsOptional()
  @IsIn(['income', 'expense'])
  type?: cashMovementEntity.CashMovementType;
}