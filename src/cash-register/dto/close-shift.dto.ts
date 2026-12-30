import { IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CloseShiftDto {
  // Efectivo realmente contado por el cajero al cerrar.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000000)
  countedAmount: number;

  // Observaciones del cierre (opcional). Si se envía, reemplaza la descripción del turno.
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}