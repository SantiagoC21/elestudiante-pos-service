import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
} from 'class-validator';

export class CreateAdjustmentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  variantId: number;

  // Con signo: negativo = merma o pérdida, positivo = sobrante encontrado
  @Type(() => Number)
  @IsInt()
  @Min(-100000)
  @Max(100000)
  @NotEquals(0, { message: 'La cantidad del ajuste no puede ser 0' })
  quantity: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Explica brevemente el motivo del ajuste' })
  @MaxLength(300)
  reason: string;
}