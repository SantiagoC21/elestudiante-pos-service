import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import * as saleEntity from '../entities/sale.entity';

export class ListSalesQueryDto {
  @IsOptional()
  @IsIn(['completed', 'voided'])
  status?: saleEntity.SaleStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  shiftId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sellerId?: number;

  // Ventas que incluyen un pago con este método
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  methodId?: number;

  // Busca en número de venta, comprobante, nombre y documento del cliente
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string;

  // Rango de fechas (ISO, por ejemplo 2026-10-15)
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}