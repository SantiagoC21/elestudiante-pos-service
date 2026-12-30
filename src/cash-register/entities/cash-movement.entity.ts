import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

export type CashMovementType = 'income' | 'expense';

@Entity({ name: 'cash_movements' })
export class CashMovement {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  type: CashMovementType;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  amount: number;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'movement_date', type: 'timestamptz' })
  movementDate: Date;

  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @Column({ name: 'payment_method_id', type: 'int' })
  paymentMethodId: number;

  @Column({ name: 'shift_id', type: 'int' })
  shiftId: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'is_voided', type: 'boolean' })
  isVoided: boolean;

  @Column({ name: 'voided_reason', type: 'text', nullable: true })
  voidedReason: string | null;

  @Column({ name: 'voided_at', type: 'timestamptz', nullable: true })
  voidedAt: Date | null;
}