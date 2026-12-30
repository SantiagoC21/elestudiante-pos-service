import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { CashShift } from '../cash-register/entities/cash-shift.entity';
import { Paginated } from '../common/interfaces/paginated.interface';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { CreateSaleDto } from './dto/create-sale.dto';
import { ListSalesQueryDto } from './dto/list-sales-query.dto';
import { SaleCustomerDto } from './dto/sale-customer.dto';
import { SaleItemDto } from './dto/sale-item.dto';
import { SalePaymentDto } from './dto/sale-payment.dto';
import { Payment } from './entities/payment.entity';
import { SaleDetail } from './entities/sale-detail.entity';
import { VoidSaleDto } from './dto/void-sale.dto';
import {
  SaleDocument,
  SaleDocumentType,
} from './entities/sale-document.entity';
import { Sale } from './entities/sale.entity';
import {
  SaleFull,
  SaleLineItem,
  SaleOverview,
  SalePaymentItem,
} from './interfaces/sale-view.interface';
import { SalesSummary } from './interfaces/sales-summary.interface';

// Fila cruda que devuelve una vista (snake_case, numeric como texto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

// Las fechas del filtro se interpretan en la hora de la tienda, no en UTC.
const STORE_TIME_ZONE = 'America/Lima';

// Boletas por encima de este monto (en céntimos: S/ 700.00) exigen DNI del cliente.
const BOLETA_DNI_THRESHOLD_CENTS = 70000;

// El dinero se calcula en céntimos (enteros) para evitar errores de coma flotante.
const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => cents / 100;

// Una línea del carrito ya valorizada con los datos reales de la base.
interface PricedLine {
  variantId: number;
  quantity: number;
  unitPriceCents: number;
  unitCost: number;
}



function toSaleOverview(r: Row): SaleOverview {
  return {
    saleId: r.sale_id,
    saleNumber: r.sale_number,
    saleDate: r.sale_date,
    status: r.status,
    description: r.description,
    total: Number(r.total),
    baseAmount: Number(r.base_amount),
    igvAmount: Number(r.igv_amount),
    shiftId: r.shift_id,
    sellerId: r.seller_id,
    sellerName: r.seller_name,
    voidedAt: r.voided_at,
    voidedBy: r.voided_by,
    voidedByName: r.voided_by_name,
    voidedReason: r.voided_reason,
    linesCount: r.lines_count,
    unitsCount: r.units_count,
    paymentMethods: r.payment_methods,
    documentType: r.document_type,
    documentNumber: r.document_number,
    customerDocType: r.customer_doc_type,
    customerDoc: r.customer_doc,
    customerName: r.customer_name,
  };
}

function toSaleLine(r: Row): SaleLineItem {
  return {
    detailId: r.detail_id,
    detailNum: r.detail_num,
    variantId: r.variant_id,
    sku: r.sku,
    productName: r.product_name,
    size: r.size,
    color: r.color ?? 'None',
    quantity: r.quantity,
    unitPrice: Number(r.unit_price),
    amount: Number(r.amount),
    status: r.status,
  };
}

function toSalePayment(r: Row): SalePaymentItem {
  return {
    paymentId: r.payment_id,
    methodId: r.method_id,
    methodName: r.method_name,
    isCash: r.is_cash,
    amount: Number(r.amount),
    status: r.status,
    paymentDate: r.payment_date,
  };
}

@Injectable()
export class SalesService {
  constructor(private readonly dataSource: DataSource) {}

  /** Ficha completa de una venta: cabecera + líneas + pagos. */
  async getSale(saleId: number): Promise<SaleFull> {
    const [overviewRows, lineRows, paymentRows]: [Row[], Row[], Row[]] =
      await Promise.all([
        this.dataSource.query(
          'SELECT * FROM v_sales_overview WHERE sale_id = $1',
          [saleId],
        ),
        this.dataSource.query(
          'SELECT * FROM v_sale_lines WHERE sale_id = $1 ORDER BY detail_num',
          [saleId],
        ),
        this.dataSource.query(
          'SELECT * FROM v_sale_payments WHERE sale_id = $1 ORDER BY payment_id',
          [saleId],
        ),
      ]);

    if (overviewRows.length === 0) {
      throw new NotFoundException('Venta no encontrada');
    }

    return {
      ...toSaleOverview(overviewRows[0]),
      lines: lineRows.map(toSaleLine),
      payments: paymentRows.map(toSalePayment),
    };
  }

    /** Listado paginado de ventas, de la más reciente a la más antigua. */
  async listSales(
    user: AuthUser,
    query: ListSalesQueryDto,
  ): Promise<Paginated<SaleOverview>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { where, params } = await this.buildFilters(user, query);

    const [{ total }]: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM v_sales_overview ${where}`,
      params,
    );

    const dataParams = [...params, limit, (page - 1) * limit];
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_sales_overview ${where}
       ORDER BY sale_date DESC, sale_id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return { data: rows.map(toSaleOverview), total, page, limit };
  }

  /** Totales de las ventas que cumplen los filtros (sin paginar). */
  async getSummary(
    user: AuthUser,
    query: ListSalesQueryDto,
  ): Promise<SalesSummary> {
    const { where, params } = await this.buildFilters(user, query);

    const [totals]: Row[] = await this.dataSource.query(
      `SELECT COALESCE(SUM(total) FILTER (WHERE status = 'completed'), 0) AS total,
              COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_count,
              COUNT(*) FILTER (WHERE status = 'voided')::int AS voided_count
       FROM v_sales_overview ${where}`,
      params,
    );

    const methodRows: Row[] = await this.dataSource.query(
      `SELECT p.method_id, p.method_name, SUM(p.amount) AS amount
       FROM v_sale_payments p
       WHERE p.status = 'paid'
         AND p.sale_id IN (SELECT sale_id FROM v_sales_overview ${where})
       GROUP BY p.method_id, p.method_name
       ORDER BY p.method_id`,
      params,
    );

    return {
      total: Number(totals.total),
      completedCount: totals.completed_count,
      voidedCount: totals.voided_count,
      byMethod: methodRows.map((r) => ({
        methodId: r.method_id,
        methodName: r.method_name,
        amount: Number(r.amount),
      })),
    };
  }

  /**
   * Arma el WHERE compartido por el listado y el resumen.
   * El administrador ve todo y puede filtrar por turno y vendedor.
   * El cajero solo ve el turno abierto, y únicamente si es suyo.
   */
  private async buildFilters(
    user: AuthUser,
    query: ListSalesQueryDto,
  ): Promise<{ where: string; params: unknown[] }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (user.role === 'admin') {
      if (query.shiftId) conditions.push(`shift_id = ${add(query.shiftId)}`);
      if (query.sellerId) conditions.push(`seller_id = ${add(query.sellerId)}`);
    } else {
      const shift = await this.dataSource
        .getRepository(CashShift)
        .findOne({ where: { status: 'open' } });
      if (shift && shift.userId === user.id) {
        conditions.push(`shift_id = ${add(shift.id)}`);
      } else {
        conditions.push('FALSE');
      }
    }

    if (query.status) conditions.push(`status = ${add(query.status)}`);

    if (query.methodId) {
      conditions.push(
        `EXISTS (SELECT 1 FROM v_sale_payments sp
                 WHERE sp.sale_id = v_sales_overview.sale_id
                   AND sp.method_id = ${add(query.methodId)})`,
      );
    }

    if (query.from) {
      conditions.push(
        `sale_date >= (${add(query.from)}::date)::timestamp AT TIME ZONE ${add(STORE_TIME_ZONE)}`,
      );
    }
    if (query.to) {
      // "to" incluye todo ese día: se compara contra el inicio del día siguiente.
      conditions.push(
        `sale_date < ((${add(query.to)}::date + 1)::timestamp AT TIME ZONE ${add(STORE_TIME_ZONE)})`,
      );
    }

    if (query.q) {
      const like = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
      const p = add(like);
      conditions.push(
        `(sale_number ILIKE ${p} OR document_number ILIKE ${p}
          OR customer_name ILIKE ${p} OR customer_doc ILIKE ${p})`,
      );
    }

    return {
      where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
      params,
    };
  }

  // Aquí entran, en las partes 2 y 3, createSale() y voidSale().
    /** Registra una venta completa. Todo ocurre en una sola transacción. */
  async createSale(user: AuthUser, dto: CreateSaleDto): Promise<SaleFull> {
    // 1. Validaciones que no necesitan la base
    const items = this.mergeItems(dto.items);
    const documentType = this.resolveDocumentType(dto.customer);
    this.assertNoDuplicateMethods(dto.payments);

    const saleId = await this.dataSource.transaction(async (manager) => {
      // 2. Turno abierto. Bloqueo compartido: el cierre de caja (que pide
      //    bloqueo exclusivo) espera a que terminen las ventas en curso.
      const shift = await manager.findOne(CashShift, {
        where: { status: 'open' },
        lock: { mode: 'pessimistic_read' },
      });
      if (!shift) {
        throw new ConflictException('No hay un turno de caja abierto');
      }

      // 3-4. Variantes, stock, precios y total
      const lines = await this.priceItems(manager, items);
      const totalCents = lines.reduce(
        (sum, l) => sum + l.unitPriceCents * l.quantity,
        0,
      );

      // 5. Pagos
      await this.assertPayments(manager, dto.payments, totalCents);

      // 6. Reglas del comprobante
      if (
        documentType === 'boleta' &&
        totalCents > BOLETA_DNI_THRESHOLD_CENTS &&
        dto.customer?.docType !== 'DNI'
      ) {
        throw new BadRequestException(
          'Las boletas de más de S/ 700 requieren el DNI del cliente',
        );
      }

      // 7. Escritura
      const now = new Date();
      const [{ n }]: Row[] = await manager.query(
        `SELECT nextval('sales_number_seq') AS n`,
      );
      const saleNumber = `V-${String(n).padStart(6, '0')}`;

      const sale = await manager.save(
        manager.create(Sale, {
          shiftId: shift.id,
          saleNumber,
          saleDate: now,
          status: 'completed',
          description: dto.description ?? null,
          total: fromCents(totalCents),
          voidedAt: null,
          voidedReason: null,
          voidedBy: null,
          createdAt: now,
          lastUpdateAt: now,
        }),
      );

      const details = await manager.save(
        manager.create(
          SaleDetail,
          lines.map((l, i) => ({
            saleId: sale.id,
            detailNum: i + 1,
            variantId: l.variantId,
            unitPrice: fromCents(l.unitPriceCents),
            unitCost: l.unitCost,
            quantity: l.quantity,
            amount: fromCents(l.unitPriceCents * l.quantity),
            description: null,
            status: 'active' as const,
            createdAt: now,
            lastUpdateAt: now,
          })),
        ),
      );

      // Descuento de stock: un movimiento negativo por línea
      await manager.save(
        manager.create(
          InventoryMovement,
          details.map((d) => ({
            variantId: d.variantId,
            type: 'sale' as const,
            quantity: -d.quantity,
            unitCost: d.unitCost,
            description: `Venta ${saleNumber}`,
            saleDetailId: d.id,
            movementDate: now,
            createdBy: user.id,
            createdAt: now,
          })),
        ),
      );

      await manager.save(
        manager.create(
          Payment,
          dto.payments.map((p) => ({
            saleId: sale.id,
            methodId: p.methodId,
            reference: null,
            description: null,
            paymentDate: now,
            amount: fromCents(toCents(p.amount)),
            status: 'paid' as const,
            createdAt: now,
            lastUpdateAt: now,
          })),
        ),
      );

      // Comprobante: el correlativo se toma al final para retener su
      // bloqueo el menor tiempo posible.
      const { series, number } = await this.nextDocumentNumber(
        manager,
        documentType,
      );
      await manager.save(
        manager.create(SaleDocument, {
          saleId: sale.id,
          type: documentType,
          series,
          number,
          issueDate: now,
          customerDocType: dto.customer?.docType ?? null,
          customerDoc: dto.customer?.doc ?? null,
          customerName: dto.customer?.name ?? null,
          total: fromCents(totalCents),
          status: 'issued',
          createdAt: now,
        }),
      );

      return sale.id;
    });

    // Fuera de la transacción: ya confirmada, se lee la ficha completa.
    return this.getSale(saleId);
  }

    /** Anula una venta: estados, pagos, comprobante y devolución del stock. */
  async voidSale(
    user: AuthUser,
    saleId: number,
    dto: VoidSaleDto,
  ): Promise<SaleFull> {
    await this.dataSource.transaction(async (manager) => {
      // Bloquea la venta: dos anulaciones simultáneas no pueden pasar a la vez.
      const sale = await manager.findOne(Sale, {
        where: { id: saleId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!sale) throw new NotFoundException('Venta no encontrada');
      if (sale.status === 'voided') {
        throw new ConflictException('La venta ya está anulada');
      }

      // Bloqueo compartido del turno: el cierre de caja espera a que
      // termine esta anulación (y a la inversa).
      const shift = await manager.findOneOrFail(CashShift, {
        where: { id: sale.shiftId },
        lock: { mode: 'pessimistic_read' },
      });
      if (shift.status !== 'open') {
        throw new ConflictException(
          'No se puede anular una venta de un turno cerrado',
        );
      }
      if (user.role !== 'admin' && shift.userId !== user.id) {
        throw new ForbiddenException('Esta venta pertenece a otro turno');
      }

      const now = new Date();
      const details = await manager.find(SaleDetail, { where: { saleId } });

      // La venta: un solo UPDATE, porque el CHECK exige los 3 datos de
      // anulación juntos.
      await manager.update(Sale, saleId, {
        status: 'voided',
        voidedAt: now,
        voidedBy: user.id,
        voidedReason: dto.reason,
        lastUpdateAt: now,
      });

      await manager.update(
        SaleDetail,
        { saleId },
        { status: 'voided', lastUpdateAt: now },
      );
      await manager.update(
        Payment,
        { saleId },
        { status: 'voided', lastUpdateAt: now },
      );
      await manager.update(SaleDocument, { saleId }, { status: 'voided' });

      // El stock vuelve con movimientos nuevos. Los movimientos de la venta
      // original NO se tocan: el historial queda completo.
      await manager.save(
        manager.create(
          InventoryMovement,
          details.map((d) => ({
            variantId: d.variantId,
            type: 'return' as const,
            quantity: d.quantity,
            unitCost: d.unitCost,
            description: `Anulación de venta ${sale.saleNumber}`,
            saleDetailId: null,
            movementDate: now,
            createdBy: user.id,
            createdAt: now,
          })),
        ),
      );
    });

    return this.getSale(saleId);
  }


    // ---------- helpers privados ----------

  /** Une líneas repetidas de la misma variante sumando cantidades. */
  private mergeItems(
    items: SaleItemDto[],
  ): { variantId: number; quantity: number }[] {
    const merged = new Map<number, number>();
    for (const item of items) {
      merged.set(
        item.variantId,
        (merged.get(item.variantId) ?? 0) + item.quantity,
      );
    }
    return [...merged].map(([variantId, quantity]) => ({
      variantId,
      quantity,
    }));
  }

  /** RUC con razón social -> factura. Todo lo demás -> boleta. */
  private resolveDocumentType(customer?: SaleCustomerDto): SaleDocumentType {
    if (!customer) return 'boleta';

    const expectedLength = customer.docType === 'DNI' ? 8 : 11;
    if (customer.doc.length !== expectedLength) {
      throw new BadRequestException(
        `El ${customer.docType} debe tener ${expectedLength} dígitos`,
      );
    }
    if (customer.docType === 'RUC') {
      if (!customer.name) {
        throw new BadRequestException(
          'La factura requiere la razón social del cliente',
        );
      }
      return 'factura';
    }
    return 'boleta';
  }

  private assertNoDuplicateMethods(payments: SalePaymentDto[]): void {
    const ids = payments.map((p) => p.methodId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'No se puede repetir un método de pago en la misma venta',
      );
    }
  }

  /**
   * Bloquea las variantes, comprueba que existan, estén activas y tengan
   * stock, y devuelve cada línea con el precio y costo reales.
   */
  private async priceItems(
    manager: EntityManager,
    items: { variantId: number; quantity: number }[],
  ): Promise<PricedLine[]> {
    const ids = items.map((i) => i.variantId);

    // FOR UPDATE OF v: otra venta de la misma prenda espera a que ésta termine
    const variants: Row[] = await manager.query(
      `SELECT v.id AS variant_id,
              p.name AS product_name,
              v.size,
              v.color,
              COALESCE(v.price_override, p.base_price) AS price,
              p.cost_price AS cost,
              (v.is_active AND p.is_active) AS is_active
       FROM variants v
       JOIN products p ON p.id = v.product_id
       WHERE v.id = ANY($1::int[])
       ORDER BY v.id
       FOR UPDATE OF v`,
      [ids],
    );

    const stockRows: Row[] = await manager.query(
      `SELECT variant_id, COALESCE(SUM(quantity), 0)::int AS stock
       FROM inventory_movements
       WHERE variant_id = ANY($1::int[])
       GROUP BY variant_id`,
      [ids],
    );

    const variantById = new Map(variants.map((v) => [v.variant_id, v]));
    const stockById = new Map(stockRows.map((s) => [s.variant_id, s.stock]));

    return items.map((item) => {
      const v = variantById.get(item.variantId);
      if (!v) {
        throw new BadRequestException(
          `La variante ${item.variantId} no existe`,
        );
      }

      const label = [v.product_name, v.size, v.color]
        .filter(Boolean)
        .join(' ');
      if (!v.is_active) {
        throw new BadRequestException(`${label} no está disponible para la venta`);
      }

      const available: number = stockById.get(item.variantId) ?? 0;
      if (item.quantity > available) {
        throw new ConflictException(
          `Stock insuficiente de ${label}: disponible ${available}, solicitado ${item.quantity}`,
        );
      }

      return {
        variantId: item.variantId,
        quantity: item.quantity,
        unitPriceCents: toCents(Number(v.price)),
        unitCost: Number(v.cost),
      };
    });
  }

  /** Métodos activos y suma exacta igual al total de la venta. */
  private async assertPayments(
    manager: EntityManager,
    payments: SalePaymentDto[],
    totalCents: number,
  ): Promise<void> {
    const ids = payments.map((p) => p.methodId);
    const rows: Row[] = await manager.query(
      `SELECT id FROM payment_methods
       WHERE id = ANY($1::int[]) AND status = 'active'`,
      [ids],
    );
    if (rows.length !== ids.length) {
      throw new BadRequestException('Método de pago no válido');
    }

    const paidCents = payments.reduce((sum, p) => sum + toCents(p.amount), 0);
    if (paidCents !== totalCents) {
      throw new BadRequestException(
        `Los pagos (S/ ${fromCents(paidCents).toFixed(2)}) no coinciden con el total (S/ ${fromCents(totalCents).toFixed(2)})`,
      );
    }
  }

  /**
   * Toma el siguiente correlativo de la serie activa. El SELECT ... FOR UPDATE
   * bloquea la fila hasta que termine la transacción: dos ventas simultáneas
   * no pueden tomar el mismo número, y si la venta falla el número no se pierde.
   */
  private async nextDocumentNumber(
    manager: EntityManager,
    type: SaleDocumentType,
  ): Promise<{ series: string; number: number }> {
    const [row]: Row[] = await manager.query(
      `SELECT series, last_number
       FROM document_series
       WHERE type = $1 AND is_active
       FOR UPDATE`,
      [type],
    );
    if (!row) {
      throw new InternalServerErrorException(
        `No hay una serie activa para ${type}`,
      );
    }

    const number: number = row.last_number + 1;
    await manager.query(
      'UPDATE document_series SET last_number = $1 WHERE series = $2',
      [number, row.series],
    );
    return { series: row.series, number };
  }


}