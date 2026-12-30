import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsNumber, IsPositive, IsString, Max, MaxLength, Min } from 'class-validator';
import * as cashMovementEntity from '../entities/cash-movement.entity';

export class CreateCashMovementDto {
  @IsIn(['income', 'expense'])
  type: cashMovementEntity.CashMovementType;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(1000000)
  amount: number;

  // La base exige una descripción no vacía (sin contar espacios).
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  description: string;

  @IsInt()
  @Min(1)
  categoryId: number;

  @IsInt()
  @Min(1)
  paymentMethodId: number;
}