import { IsInt, Max, Min } from 'class-validator';

// Una línea del carrito. El precio NO viene del cliente: lo lee el backend.
export class SaleItemDto {
  @IsInt()
  @Min(1)
  variantId: number;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity: number;
}