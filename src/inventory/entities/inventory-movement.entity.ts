import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

export type InventoryMovementType =
  | 'purchase'
  | 'sale'
  | 'return'
  | 'adjustment';

@Entity('inventory_movements')
export class InventoryMovement {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'variant_id', type: 'int' })
  variantId: number;

  @Column({ type: 'varchar' })
  type: InventoryMovementType;

  // Con signo: negativo para ventas, positivo para compras y devoluciones.
  @Column({ type: 'int' })
  quantity: number;

  @Column({
    name: 'unit_cost',
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  unitCost: number | null;

  @Column({ type: 'text' })
  description: string;

  // Solo las ventas lo llevan (lo exige un CHECK de la base).
  @Column({ name: 'sale_detail_id', type: 'int', nullable: true })
  saleDetailId: number | null;

  @Column({ name: 'movement_date', type: 'timestamptz' })
  movementDate: Date;

  @Column({ name: 'created_by', type: 'int' })
  createdBy: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}