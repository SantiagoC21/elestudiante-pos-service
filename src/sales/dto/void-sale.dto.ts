import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class VoidSaleDto {
  // El cajero debe sustentar la anulación: motivo obligatorio y con un mínimo de texto.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Explica brevemente el motivo de la anulación' })
  @MaxLength(300)
  reason: string;
}