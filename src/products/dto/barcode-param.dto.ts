import { Matches } from 'class-validator';

export class BarcodeParamDto {
  // Solo dígitos, entre 8 y 14 (cubre EAN-8, UPC-A, EAN-13 y similares).
  @Matches(/^\d{8,14}$/, { message: 'El código de barras debe tener entre 8 y 14 dígitos' })
  code: string;
}