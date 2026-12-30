import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

export type SaleDetailStatus = 'active' | 'voided';

@Entity('sale_details')
export class SaleDetail {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'sale_id', type: 'int' })
  saleId: number;

  // Número de línea dentro de la venta (1, 2, 3...). Único por venta.
  @Column({ name: 'detail_num', type: 'int' })
  detailNum: number;

  @Column({ name: 'variant_id', type: 'int' })
  variantId: number;

  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  unitPrice: number;

  // Costo del producto al momento de la venta (para la ganancia histórica).
  @Column({
    name: 'unit_cost',
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  unitCost: number;

  @Column({ type: 'int' })
  quantity: number;

  // La base exige amount = quantity * unit_price.
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  amount: number;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar' })
  status: SaleDetailStatus;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'last_update_at', type: 'timestamptz' })
  lastUpdateAt: Date;
}