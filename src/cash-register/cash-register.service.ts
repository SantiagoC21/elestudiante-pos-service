import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Paginated } from '../common/interfaces/paginated.interface';
import { CloseShiftDto } from './dto/close-shift.dto';
import { CreateCashMovementDto } from './dto/create-cash-movement.dto';
import { ListShiftsQueryDto } from './dto/list-shifts-query.dto';
import { OpenShiftDto } from './dto/open-shift.dto';
import { VoidCashMovementDto } from './dto/void-cash-movement.dto';
import { CashMovement } from './entities/cash-movement.entity';
import { CashShift } from './entities/cash-shift.entity';
import { CashMovementDetail } from './interfaces/cash-movement-detail.interface';
import {
  ShiftDetail,
  ShiftOverview,
  ShiftPaymentTotal,
} from './interfaces/shift-overview.interface';

// Fila cruda que devuelve una vista (snake_case, numeric como texto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

const toNumberOrNull = (value: string | null): number | null =>
  value === null ? null : Number(value);

function toShiftOverview(r: Row): ShiftOverview {
  return {
    shiftId: r.shift_id,
    userId: r.user_id,
    userName: r.user_name,
    status: r.status,
    openedAt: r.opened_at,
    closedAt: r.closed_at,
    openingAmount: Number(r.opening_amount),
    cashSales: Number(r.cash_sales),
    cashIncome: Number(r.cash_income),
    cashExpense: Number(r.cash_expense),
    expectedCash: Number(r.expected_calc),
    expectedAmount: toNumberOrNull(r.expected_amount),
    countedAmount: toNumberOrNull(r.counted_amount),
    difference: toNumberOrNull(r.difference),
    description: r.description,
    salesCount: r.sales_count,
    totalCollected: Number(r.total_collected),
  };
}

function toPaymentTotal(r: Row): ShiftPaymentTotal {
  return {
    paymentMethodId: r.payment_method_id,
    methodName: r.method_name,
    isCash: r.is_cash,
    total: Number(r.total),
    paymentsCount: r.payments_count,
  };
}

function toMovementDetail(r: Row): CashMovementDetail {
  return {
    movementId: r.movement_id,
    shiftId: r.shift_id,
    type: r.type,
    amount: Number(r.amount),
    description: r.description,
    movementDate: r.movement_date,
    categoryId: r.category_id,
    categoryName: r.category_name,
    paymentMethodId: r.payment_method_id,
    paymentMethodName: r.payment_method_name,
    isCash: r.is_cash,
    isVoided: r.is_voided,
    voidedReason: r.voided_reason,
    voidedAt: r.voided_at,
    createdAt: r.created_at,
  };
}

@Injectable()
export class CashRegisterService {
  constructor(
    @InjectRepository(CashShift)
    private readonly shifts: Repository<CashShift>,
    @InjectRepository(CashMovement)
    private readonly movements: Repository<CashMovement>,
    private readonly dataSource: DataSource,
  ) {}


    /** Ficha completa de un turno: resumen + desglose por método de pago. */
  async getShiftDetail(shiftId: number): Promise<ShiftDetail> {
    const [overviewRows, totalRows]: [Row[], Row[]] = await Promise.all([
      this.dataSource.query(
        'SELECT * FROM v_shift_overview WHERE shift_id = $1',
        [shiftId],
      ),
      this.dataSource.query(
        `SELECT * FROM v_shift_payment_totals
         WHERE shift_id = $1
         ORDER BY method_name`,
        [shiftId],
      ),
    ]);

    if (overviewRows.length === 0) {
      throw new NotFoundException('Turno no encontrado');
    }

    return {
      ...toShiftOverview(overviewRows[0]),
      paymentTotals: totalRows.map(toPaymentTotal),
    };
  }

  /** Turno abierto actual. Que no haya turno es un estado normal, no un error. */
  async getCurrentShift(): Promise<{ shift: ShiftDetail | null }> {
    const open = await this.shifts.findOne({ where: { status: 'open' } });
    if (!open) return { shift: null };
    return { shift: await this.getShiftDetail(open.id) };
  }

  /** Movimientos de un turno, del más reciente al más antiguo. */
  async listMovements(shiftId: number): Promise<CashMovementDetail[]> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_cash_movements_detail
       WHERE shift_id = $1
       ORDER BY movement_date DESC, movement_id DESC`,
      [shiftId],
    );
    return rows.map(toMovementDetail);
  }

  /** Historial de turnos (para el admin), paginado. */
  async listShifts(query: ListShiftsQueryDto): Promise<Paginated<ShiftOverview>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const params: unknown[] = [];
    let where = '';
    if (query.status) {
      params.push(query.status);
      where = `WHERE status = $${params.length}`;
    }

    const [{ total }]: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM v_shift_overview ${where}`,
      params,
    );

    const dataParams = [...params, limit, (page - 1) * limit];
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_shift_overview ${where}
       ORDER BY opened_at DESC, shift_id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return { data: rows.map(toShiftOverview), total, page, limit };
  }

  async openShift(user: AuthUser, dto: OpenShiftDto): Promise<ShiftDetail> {
    const alreadyOpen = await this.shifts.findOne({ where: { status: 'open' } });
    if (alreadyOpen) {
      throw new ConflictException('Ya hay un turno de caja abierto');
    }

    try {
      const shift = await this.shifts.save(
        this.shifts.create({
          userId: user.id,
          openedAt: new Date(),
          closedAt: null,
          openingAmount: dto.openingAmount,
          expectedAmount: null,
          countedAmount: null,
          difference: null,
          status: 'open',
          description: dto.description?.trim() || null,
        }),
      );
      return this.getShiftDetail(shift.id);
    } catch (error) {
      // 23505 = violación de unique: dos personas abrieron "a la vez" y
      // el índice parcial ux_cash_shifts_single_open frenó a la segunda.
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException('Ya hay un turno de caja abierto');
      }
      throw error;
    }
  }

  async createMovement(
    dto: CreateCashMovementDto,
  ): Promise<CashMovementDetail> {
    const shift = await this.shifts.findOne({ where: { status: 'open' } });
    if (!shift) {
      throw new ConflictException('No hay un turno de caja abierto');
    }

    const [category]: Row[] = await this.dataSource.query(
      'SELECT type, is_active FROM movement_categories WHERE id = $1',
      [dto.categoryId],
    );
    if (!category || !category.is_active) {
      throw new BadRequestException('Categoría no válida');
    }
    if (category.type !== dto.type) {
      throw new BadRequestException(
        'La categoría no corresponde al tipo de movimiento',
      );
    }

    const [method]: Row[] = await this.dataSource.query(
      'SELECT status FROM payment_methods WHERE id = $1',
      [dto.paymentMethodId],
    );
    if (!method || method.status !== 'active') {
      throw new BadRequestException('Método de pago no válido');
    }

    const now = new Date();
    const movement = await this.movements.save(
      this.movements.create({
        type: dto.type,
        amount: dto.amount,
        description: dto.description,
        movementDate: now,
        categoryId: dto.categoryId,
        paymentMethodId: dto.paymentMethodId,
        shiftId: shift.id,
        createdAt: now,
        isVoided: false,
        voidedReason: null,
        voidedAt: null,
      }),
    );

    return this.getMovement(movement.id);
  }

  async voidMovement(
    user: AuthUser,
    movementId: number,
    dto: VoidCashMovementDto,
  ): Promise<CashMovementDetail> {
    const movement = await this.movements.findOne({ where: { id: movementId } });
    if (!movement) throw new NotFoundException('Movimiento no encontrado');
    if (movement.isVoided) {
      throw new ConflictException('El movimiento ya está anulado');
    }

    const shift = await this.shifts.findOneOrFail({
      where: { id: movement.shiftId },
    });
    if (shift.status !== 'open') {
      throw new ConflictException(
        'No se puede anular un movimiento de un turno cerrado',
      );
    }
    this.assertOwnerOrAdmin(user, shift);

    // El filtro isVoided:false evita una doble anulación simultánea.
    const result = await this.movements.update(
      { id: movementId, isVoided: false },
      { isVoided: true, voidedReason: dto.reason, voidedAt: new Date() },
    );
    if (!result.affected) {
      throw new ConflictException('El movimiento ya está anulado');
    }

    return this.getMovement(movementId);
  }

  async closeShift(user: AuthUser, dto: CloseShiftDto): Promise<ShiftDetail> {
    const shiftId = await this.dataSource.transaction(async (manager) => {
      // Bloquea la fila del turno mientras se cierra.
      const shift = await manager.findOne(CashShift, {
        where: { status: 'open' },
        lock: { mode: 'pessimistic_write' },
      });
      if (!shift) {
        throw new ConflictException('No hay un turno de caja abierto');
      }
      this.assertOwnerOrAdmin(user, shift);

      // El esperado lo calcula la base (v_shift_summary), nunca el cliente.
      const [summary]: Row[] = await manager.query(
        'SELECT expected_calc FROM v_shift_summary WHERE shift_id = $1',
        [shift.id],
      );
      const expected = Number(summary.expected_calc);
      const difference =
        Math.round((dto.countedAmount - expected) * 100) / 100;

      // Un solo UPDATE: el CHECK de la tabla exige que closed_at,
      // expected_amount y counted_amount se llenen juntos.
      await manager.update(
        CashShift,
        { id: shift.id, status: 'open' },
        {
          status: 'closed',
          closedAt: new Date(),
          expectedAmount: expected,
          countedAmount: dto.countedAmount,
          difference,
          description: dto.description?.trim() || shift.description,
        },
      );

      return shift.id;
    });

    return this.getShiftDetail(shiftId);
  }

    /** Movimientos del turno abierto (lista vacía si no hay turno). */
  async listCurrentMovements(): Promise<CashMovementDetail[]> {
    const open = await this.shifts.findOne({ where: { status: 'open' } });
    return open ? this.listMovements(open.id) : [];
  }

  // ---------- helpers privados ----------

  private async getMovement(movementId: number): Promise<CashMovementDetail> {
    const rows: Row[] = await this.dataSource.query(
      'SELECT * FROM v_cash_movements_detail WHERE movement_id = $1',
      [movementId],
    );
    return toMovementDetail(rows[0]);
  }

  private assertOwnerOrAdmin(user: AuthUser, shift: CashShift): void {
    if (user.role !== 'admin' && shift.userId !== user.id) {
      throw new ForbiddenException('Este turno pertenece a otro usuario');
    }
  }
}

