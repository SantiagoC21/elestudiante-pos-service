import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

export type CashShiftStatus = 'open' | 'closed';

@Entity({ name: 'cash_shifts' })
export class CashShift {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @Column({ name: 'opened_at', type: 'timestamptz' })
  openedAt: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @Column({ name: 'opening_amount', type: 'numeric', precision: 12, scale: 2, transformer: numericTransformer })
  openingAmount: number;

  @Column({ name: 'expected_amount', type: 'numeric', precision: 12, scale: 2, nullable: true, transformer: numericTransformer })
  expectedAmount: number | null;

  @Column({ name: 'counted_amount', type: 'numeric', precision: 12, scale: 2, nullable: true, transformer: numericTransformer })
  countedAmount: number | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, nullable: true, transformer: numericTransformer })
  difference: number | null;

  @Column({ type: 'varchar' })
  status: CashShiftStatus;

  @Column({ type: 'text', nullable: true })
  description: string | null;
}