import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

export type SaleDocumentType = 'boleta' | 'factura';
export type SaleDocumentStatus = 'issued' | 'voided';
export type CustomerDocType = 'RUC' | 'DNI';

@Entity('sale_documents')
export class SaleDocument {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'sale_id', type: 'int' })
  saleId: number;

  @Column({ type: 'varchar' })
  type: SaleDocumentType;

  @Column({ type: 'varchar' })
  series: string;

  @Column({ type: 'int' })
  number: number;

  @Column({ name: 'issue_date', type: 'timestamptz' })
  issueDate: Date;

  @Column({ name: 'customer_doc_type', type: 'varchar', nullable: true })
  customerDocType: CustomerDocType | null;

  @Column({ name: 'customer_doc', type: 'varchar', nullable: true })
  customerDoc: string | null;

  @Column({ name: 'customer_name', type: 'varchar', nullable: true })
  customerName: string | null;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  total: number;

  @Column({ type: 'varchar' })
  status: SaleDocumentStatus;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}