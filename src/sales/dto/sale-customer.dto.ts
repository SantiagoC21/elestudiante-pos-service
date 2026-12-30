import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import * as saleDocumentEntity from '../entities/sale-document.entity';

// Datos del cliente. Todo el bloque es opcional en la venta:
// si no se envía, la venta sale como boleta sin cliente.
export class SaleCustomerDto {
  @IsIn(['DNI', 'RUC'])
  docType: saleDocumentEntity.CustomerDocType;

  @Matches(/^(\d{8}|\d{11})$/, {
    message: 'El documento debe tener 8 dígitos (DNI) u 11 dígitos (RUC)',
  })
  doc: string;

  // Nombre o razón social. Obligatorio para factura (lo valida el servicio).
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;
}