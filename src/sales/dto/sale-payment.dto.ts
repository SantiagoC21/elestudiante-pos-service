import { IsInt, IsNumber, IsPositive, Max, Min } from 'class-validator';

// Un pago de la venta. Una venta puede tener varios (pago mixto).
export class SalePaymentDto {
  @IsInt()
  @Min(1)
  methodId: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(1000000)
  amount: number;
}