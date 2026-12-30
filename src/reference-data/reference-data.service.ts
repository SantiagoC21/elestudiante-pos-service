import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CashMovementType } from '../cash-register/entities/cash-movement.entity';
import {
  MovementCategoryItem,
  PaymentMethodItem,
} from './interfaces/reference-data.interface';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

@Injectable()
export class ReferenceDataService {
  constructor(private readonly dataSource: DataSource) {}

  /** Métodos de pago activos, en el orden de la tabla. */
  async findPaymentMethods(): Promise<PaymentMethodItem[]> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT id, type, short_name, method_name, is_cash
       FROM payment_methods
       WHERE status = 'active'
       ORDER BY id`,
    );

    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      shortName: r.short_name,
      name: r.method_name,
      isCash: r.is_cash,
    }));
  }

  /** Categorías activas de movimientos de caja, opcionalmente de un solo tipo. */
  async findMovementCategories(
    type?: CashMovementType,
  ): Promise<MovementCategoryItem[]> {
    const params: unknown[] = [];
    let where = 'WHERE is_active';
    if (type) {
      params.push(type);
      where += ` AND type = $${params.length}`;
    }

    const rows: Row[] = await this.dataSource.query(
      `SELECT id, name, type
       FROM movement_categories
       ${where}
       ORDER BY type, id`,
      params,
    );

    return rows.map((r) => ({ id: r.id, name: r.name, type: r.type }));
  }
}