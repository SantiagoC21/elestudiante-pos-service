import { IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class OpenShiftDto {
  // Efectivo con el que arranca la caja (el sencillo). La base exige >= 0.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000000)
  openingAmount: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}