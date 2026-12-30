import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateVariantDto {
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  sku?: string;

  // "" = quitar la talla
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  size?: string;

  // "" o "None" = quitar el color
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  // null = quitar el precio propio y volver al precio base del producto
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99999.99)
  priceOverride?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  minimumStock?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  // true: vuelve a generar el SKU con el formato automático (útil al cambiar talla o color)
  @IsOptional()
  @IsBoolean()
  regenerateSku?: boolean;
}