import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trimOrUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

export class CreateVariantDto {
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  size?: string;

  // "None" o vacío = sin color
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  // Si no se manda, se genera (ej. BLU-L)
  @Transform(trimOrUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  sku?: string;

  // Precio propio de la variante; si no se manda, usa el precio base del producto
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999.99)
  priceOverride?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  minimumStock?: number;

  // Se registra como movimiento de ajuste "Stock inicial"
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  initialStock?: number;
}