import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Paginated } from '../common/interfaces/paginated.interface';
import { CreateAdjustmentDto } from './dto/create-adjustment.dto';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { ListInventoryQueryDto } from './dto/list-inventory-query.dto';
import { ListMovementsQueryDto } from './dto/list-movements-query.dto';
import { InventoryMovement } from './entities/inventory-movement.entity';
import {
  InventoryMovementItem,
  InventorySummary,
  InventoryVariant,
} from './interfaces/inventory.interface';

// Fila cruda que devuelve una vista (snake_case, numeric como texto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

// Las fechas del filtro se interpretan en la hora de la tienda, no en UTC.
const STORE_TIME_ZONE = 'America/Lima';

// Escapa % y _ para que se busquen como texto y no como comodines
const escapeLike = (s: string): string => s.replace(/[\\%_]/g, '\\$&');

const isAdmin = (user: AuthUser): boolean => user.role === 'admin';

function toInventoryVariant(r: Row, admin: boolean): InventoryVariant {
  return {
    variantId: r.variant_id,
    sku: r.sku,
    barCode: r.bar_code,
    productId: r.product_id,
    productName: r.product_name,
    categoryId: r.category_id,
    categoryName: r.category_name,
    size: r.size,
    color: r.color ?? 'None',
    price: Number(r.price),
    cost: admin ? Number(r.cost) : null,
    stock: r.stock,
    minimumStock: r.minimum_stock,
    stockStatus: r.stock_status,
    stockValue: admin ? Number(r.stock_value) : null,
    variantIsActive: r.variant_is_active,
    productIsActive: r.product_is_active,
    isActive: r.is_active,
  };
}

function toMovement(r: Row): InventoryMovementItem {
  return {
    movementId: r.movement_id,
    variantId: r.variant_id,
    sku: r.sku,
    productName: r.product_name,
    size: r.size,
    color: r.color ?? 'None',
    type: r.type,
    quantity: r.quantity,
    unitCost: r.unit_cost === null ? null : Number(r.unit_cost),
    description: r.description,
    saleId: r.sale_id,
    movementDate: r.movement_date,
    createdBy: r.created_by,
    createdByName: r.created_by_name,
    balanceAfter: r.balance_after,
  };
}

@Injectable()
export class InventoryService {
  constructor(private readonly dataSource: DataSource) {}

  /** Inventario por variante, con stock y estado. */
  async listVariants(
    user: AuthUser,
    query: ListInventoryQueryDto,
    onlyAlerts = false,
  ): Promise<Paginated<InventoryVariant>> {
    const admin = isAdmin(user);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;

    const where: string[] = [];
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    // Stock bajo: solo variantes que se pueden vender. El cajero siempre ve solo activas.
    const activity = onlyAlerts || !admin ? 'active' : (query.activity ?? 'active');
    if (activity === 'active') where.push('is_active');
    if (activity === 'inactive') where.push('NOT is_active');

    if (query.categoryId) where.push(`category_id = ${add(query.categoryId)}`);

    if (onlyAlerts) {
      where.push(`stock_status IN ('out', 'low')`);
    } else if (query.stock) {
      where.push(`stock_status = ${add(query.stock)}`);
    }

    // Cada palabra escrita debe coincidir con alguna columna ("buzo 6", "buzo azul")
    const tokens = (query.search ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 5);
    for (const token of tokens) {
      const escaped = escapeLike(token);
      const like = add(`%${escaped}%`);
      const exact = add(escaped);
      where.push(
        `(unaccent(product_name) ILIKE unaccent(${like})
          OR sku ILIKE ${like}
          OR bar_code ILIKE ${like}
          OR unaccent(COALESCE(color, '')) ILIKE unaccent(${like})
          OR size ILIKE ${exact})`,
      );
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [{ total }]: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM v_inventory_variants ${whereSql}`,
      params,
    );

    const dataParams = [...params];
    let orderSql = 'product_name, variant_id';
    if (onlyAlerts) {
      orderSql = 'stock ASC, product_name, variant_id';
    } else if (tokens.length > 0) {
      // Con búsqueda, primero los productos cuyo nombre EMPIEZA con lo escrito
      const prefix = add(`${escapeLike(tokens[0])}%`);
      dataParams.push(params[params.length - 1]);
      orderSql = `(unaccent(product_name) ILIKE unaccent(${prefix})) DESC, product_name, variant_id`;
    }
    dataParams.push(limit, (page - 1) * limit);

    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_inventory_variants ${whereSql}
       ORDER BY ${orderSql}
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return {
      data: rows.map((r) => toInventoryVariant(r, admin)),
      total,
      page,
      limit,
    };
  }

  /** Tarjetas de la pantalla: solo variantes activas. */
  async getSummary(user: AuthUser): Promise<InventorySummary> {
    const [r]: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS variants_count,
              COALESCE(SUM(GREATEST(stock, 0)), 0)::int AS total_units,
              COUNT(*) FILTER (WHERE stock_status = 'out')::int AS out_count,
              COUNT(*) FILTER (WHERE stock_status = 'low')::int AS low_count,
              COALESCE(SUM(stock_value), 0) AS stock_value
       FROM v_inventory_variants
       WHERE is_active`,
    );
    return {
      variantsCount: r.variants_count,
      totalUnits: r.total_units,
      outCount: r.out_count,
      lowCount: r.low_count,
      stockValue: isAdmin(user) ? Number(r.stock_value) : null,
    };
  }

  /** Historial de movimientos, del más reciente al más antiguo. */
  async listMovements(
    query: ListMovementsQueryDto,
  ): Promise<Paginated<InventoryMovementItem>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 30;

    const where: string[] = [];
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.variantId) where.push(`variant_id = ${add(query.variantId)}`);
    if (query.type) where.push(`type = ${add(query.type)}`);
    if (query.from) {
      where.push(
        `movement_date >= (${add(query.from)}::date)::timestamp AT TIME ZONE ${add(STORE_TIME_ZONE)}`,
      );
    }
    if (query.to) {
      // "to" incluye todo ese día: se compara contra el inicio del día siguiente.
      where.push(
        `movement_date < ((${add(query.to)}::date + 1)::timestamp AT TIME ZONE ${add(STORE_TIME_ZONE)})`,
      );
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [{ total }]: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM v_inventory_movements ${whereSql}`,
      params,
    );

    const dataParams = [...params, limit, (page - 1) * limit];
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_inventory_movements ${whereSql}
       ORDER BY movement_date DESC, movement_id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return { data: rows.map(toMovement), total, page, limit };
  }

  /** Ingreso de mercadería: una o varias líneas en una sola transacción. */
  async createPurchase(
    user: AuthUser,
    dto: CreatePurchaseDto,
  ): Promise<InventoryMovementItem[]> {
    const movementIds = await this.dataSource.transaction(async (manager) => {
      const variantIds = [...new Set(dto.items.map((i) => i.variantId))];
      const variants: Row[] = await manager.query(
        `SELECT v.id, v.product_id, (v.is_active AND p.is_active) AS is_active
         FROM variants v
         JOIN products p ON p.id = v.product_id
         WHERE v.id = ANY($1::int[])`,
        [variantIds],
      );
      const variantById = new Map(variants.map((v) => [v.id, v]));

      for (const item of dto.items) {
        const variant = variantById.get(item.variantId);
        if (!variant) {
          throw new BadRequestException(`La variante ${item.variantId} no existe`);
        }
        if (!variant.is_active) {
          throw new BadRequestException(
            `La variante ${item.variantId} está inactiva: actívala antes de ingresar mercadería`,
          );
        }
      }

      const now = new Date();
      const description = dto.description ?? 'Compra de mercadería';

      const saved = await manager.save(
        manager.create(
          InventoryMovement,
          dto.items.map((i) => ({
            variantId: i.variantId,
            type: 'purchase' as const,
            quantity: i.quantity,
            unitCost: i.unitCost,
            description,
            saleDetailId: null,
            movementDate: now,
            createdBy: user.id,
            createdAt: now,
          })),
        ),
      );

      // El costo vive en el producto: si se pide, queda el de la última línea de cada producto
      if (dto.updateProductCost) {
        for (const item of dto.items) {
          const variant = variantById.get(item.variantId)!;
          await manager.query(
            `UPDATE products SET cost_price = $1, last_update_at = $2 WHERE id = $3`,
            [item.unitCost, now, variant.product_id],
          );
        }
      }

      return saved.map((m) => m.id);
    });

    return this.getMovementsByIds(movementIds);
  }

  /** Ajuste de stock (con signo). El stock nunca puede quedar negativo. */
  async createAdjustment(
    user: AuthUser,
    dto: CreateAdjustmentDto,
  ): Promise<InventoryMovementItem> {
    const movementId = await this.dataSource.transaction(async (manager) => {
      // Bloquea la variante: una venta de la misma prenda espera a que termine el ajuste
      const [variant]: Row[] = await manager.query(
        `SELECT v.id, p.cost_price
         FROM variants v
         JOIN products p ON p.id = v.product_id
         WHERE v.id = $1
         FOR UPDATE OF v`,
        [dto.variantId],
      );
      if (!variant) throw new NotFoundException('Variante no encontrada');

      const [{ stock }]: Row[] = await manager.query(
        `SELECT COALESCE(SUM(quantity), 0)::int AS stock
         FROM inventory_movements
         WHERE variant_id = $1`,
        [dto.variantId],
      );
      if (stock + dto.quantity < 0) {
        throw new ConflictException(
          `El ajuste dejaría el stock en ${stock + dto.quantity}: hoy hay ${stock} unidades`,
        );
      }

      const now = new Date();
      const saved = await manager.save(
        manager.create(InventoryMovement, {
          variantId: dto.variantId,
          type: 'adjustment' as const,
          quantity: dto.quantity,
          unitCost: Number(variant.cost_price),
          description: dto.reason,
          saleDetailId: null,
          movementDate: now,
          createdBy: user.id,
          createdAt: now,
        }),
      );
      return saved.id;
    });

    const [movement] = await this.getMovementsByIds([movementId]);
    return movement;
  }

  private async getMovementsByIds(ids: number[]): Promise<InventoryMovementItem[]> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_inventory_movements
       WHERE movement_id = ANY($1::int[])
       ORDER BY movement_id`,
      [ids],
    );
    return rows.map(toMovement);
  }
}