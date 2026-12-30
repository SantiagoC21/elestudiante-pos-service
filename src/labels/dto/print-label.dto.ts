import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PrintLabelDto {
  // Cantidad de etiquetas iguales a imprimir (por defecto 1)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  copies?: number;
}