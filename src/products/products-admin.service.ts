import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Paginated } from '../common/interfaces/paginated.interface';
import { BARCODE_PATTERN, barcodeFromNumber } from './barcode';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ListProductsAdminQueryDto } from './dto/list-products-admin-query.dto';
import { NextCodesQueryDto } from './dto/next-codes-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateVariantDto } from './dto/update-variant.dto';
import {
  AdminVariant,
  ProductAdminItem,
  ProductDetail,
} from './interfaces/product-admin.interface';
import { ProductCategoryItem } from './interfaces/sellable-variant.interface';

// Fila cruda que devuelve una vista (snake_case, numeric como texto).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

// Candado de PostgreSQL que serializa la generación de SKU y códigos de barras
const CODES_LOCK_KEY = 704201;

// Escapa % y _ para que se busquen como texto y no como comodines
const escapeLike = (s: string): string => s.replace(/[\\%_]/g, '\\$&');

const normalizeSize = (value?: string | null): string | null => {
  const t = value?.trim();
  return t ? t : null;
};

// "None" y vacío significan "sin color"
const normalizeColor = (value?: string | null): string | null => {
  const t = value?.trim();
  return !t || t.toLowerCase() === 'none' ? null : t;
};

const cleanText = (value?: string | null): string | null => {
  const t = value?.trim();
  return t ? t : null;
};

function toProductItem(r: Row): ProductAdminItem {
  return {
    productId: r.product_id,
    productName: r.product_name,
    description: r.description,
    categoryId: r.category_id,
    categoryName: r.category_name,
    costPrice: Number(r.cost_price),
    basePrice: Number(r.base_price),
    isActive: r.is_active,
    variantsCount: r.variants_count,
    activeVariantsCount: r.active_variants_count,
    totalStock: r.total_stock,
    createdAt: r.created_at,
  };
}

function toAdminVariant(r: Row): AdminVariant {
  return {
    variantId: r.variant_id,
    sku: r.sku,
    barCode: r.bar_code,
    size: r.size,
    color: r.color ?? 'None',
    price: Number(r.price),
    priceOverride: r.price_override === null ? null : Number(r.price_override),
    minimumStock: r.minimum_stock,
    stock: r.stock,
    stockStatus: r.stock_status,
    isActive: r.variant_is_active,
  };
}

const VARIANT_SELECT = `
  SELECT iv.variant_id, iv.sku, iv.bar_code, iv.size, iv.color, iv.price,
         v.price_override, iv.minimum_stock, iv.stock, iv.stock_status,
         iv.variant_is_active
  FROM v_inventory_variants iv
  JOIN variants v ON v.id = iv.variant_id`;

@Injectable()
export class ProductsAdminService {
  constructor(private readonly dataSource: DataSource) {}

  // ---------- Productos ----------

  async listProducts(
    query: ListProductsAdminQueryDto,
  ): Promise<Paginated<ProductAdminItem>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;

    const where: string[] = [];
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    const activity = query.activity ?? 'all';
    if (activity === 'active') where.push('is_active');
    if (activity === 'inactive') where.push('NOT is_active');
    if (query.categoryId) where.push(`category_id = ${add(query.categoryId)}`);

    const tokens = (query.search ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 5);
    for (const token of tokens) {
      const like = add(`%${escapeLike(token)}%`);
      where.push(
        `(unaccent(product_name) ILIKE unaccent(${like})
          OR unaccent(category_name) ILIKE unaccent(${like}))`,
      );
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [{ total }]: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM v_products_admin ${whereSql}`,
      params,
    );

    const dataParams = [...params, limit, (page - 1) * limit];
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM v_products_admin ${whereSql}
       ORDER BY product_name, product_id
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return { data: rows.map(toProductItem), total, page, limit };
  }

  /** Producto con todas sus variantes (activas e inactivas). */
  async getProduct(productId: number): Promise<ProductDetail> {
    const [row]: Row[] = await this.dataSource.query(
      `SELECT * FROM v_products_admin WHERE product_id = $1`,
      [productId],
    );
    if (!row) throw new NotFoundException('Producto no encontrado');

    const variantRows: Row[] = await this.dataSource.query(
      `${VARIANT_SELECT} WHERE iv.product_id = $1 ORDER BY iv.variant_id`,
      [productId],
    );
    return { ...toProductItem(row), variants: variantRows.map(toAdminVariant) };
  }

  async createProduct(user: AuthUser, dto: CreateProductDto): Promise<ProductDetail> {
    await this.assertCategoryExists(dto.categoryId);

    const productId = await this.dataSource.transaction(async (manager) => {
      const costPrice = dto.costPrice ?? 0;
      const [{ id }]: Row[] = await manager.query(
        `INSERT INTO products (category_id, name, description, cost_price, base_price)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [dto.categoryId, dto.name, cleanText(dto.description), costPrice, dto.basePrice],
      );

      for (const variant of dto.variants ?? []) {
        await this.insertVariant(
          manager,
          user,
          { id, name: dto.name, costPrice },
          variant,
        );
      }
      return id as number;
    });

    return this.getProduct(productId);
  }

  async updateProduct(productId: number, dto: UpdateProductDto): Promise<ProductDetail> {
    const [exists]: Row[] = await this.dataSource.query(
      `SELECT id FROM products WHERE id = $1`,
      [productId],
    );
    if (!exists) throw new NotFoundException('Producto no encontrado');
    if (dto.categoryId !== undefined) await this.assertCategoryExists(dto.categoryId);

    const sets: string[] = [];
    const params: unknown[] = [];
    const set = (column: string, value: unknown) => {
      params.push(value);
      sets.push(`${column} = $${params.length}`);
    };

    if (dto.categoryId !== undefined) set('category_id', dto.categoryId);
    if (dto.name !== undefined) set('name', dto.name);
    if (dto.description !== undefined) set('description', cleanText(dto.description));
    if (dto.costPrice !== undefined) set('cost_price', dto.costPrice);
    if (dto.basePrice !== undefined) set('base_price', dto.basePrice);
    if (dto.isActive !== undefined) set('is_active', dto.isActive);
    if (sets.length === 0) {
      throw new BadRequestException('No hay cambios que guardar');
    }
    set('last_update_at', new Date());

    params.push(productId);
    await this.dataSource.query(
      `UPDATE products SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params,
    );
    return this.getProduct(productId);
  }

  /** "Eliminar" = desactivar: el historial de ventas queda intacto. */
  deactivateProduct(productId: number): Promise<ProductDetail> {
    return this.updateProduct(productId, { isActive: false });
  }

  // ---------- Variantes ----------

  /**
   * Vista previa del SKU y del código de barras que se asignarían.
   * No reserva nada: el valor definitivo se decide al guardar.
   * Con variantId (edición) se excluye a sí misma y se devuelve el código que ya tiene.
   */
  async previewCodes(
    query: NextCodesQueryDto,
  ): Promise<{ sku: string; barCode: string }> {
    const manager = this.dataSource.manager;
    const sku = await this.generateSku(
      manager,
      query.productName,
      normalizeSize(query.size),
      normalizeColor(query.color),
      query.variantId,
    );

    let barCode: string | null = null;
    if (query.variantId) {
      const [row]: Row[] = await manager.query(
        `SELECT bar_code FROM variants WHERE id = $1`,
        [query.variantId],
      );
      if (!row) throw new NotFoundException('Variante no encontrada');
      barCode = row.bar_code;
    }
    return { sku, barCode: barCode ?? (await this.nextBarcode(manager)) };
  }

  async createVariant(
    user: AuthUser,
    productId: number,
    dto: CreateVariantDto,
  ): Promise<AdminVariant> {
    const [product]: Row[] = await this.dataSource.query(
      `SELECT id, name, cost_price FROM products WHERE id = $1`,
      [productId],
    );
    if (!product) throw new NotFoundException('Producto no encontrado');

    const variantId = await this.dataSource.transaction((manager) =>
      this.insertVariant(
        manager,
        user,
        { id: product.id, name: product.name, costPrice: Number(product.cost_price) },
        dto,
      ),
    );
    return this.getVariant(variantId);
  }

  async updateVariant(variantId: number, dto: UpdateVariantDto): Promise<AdminVariant> {
    await this.dataSource.transaction(async (manager) => {
      const [current]: Row[] = await manager.query(
        `SELECT v.id, v.product_id, v.sku, v.size, v.color, v.bar_code,
                p.name AS product_name
         FROM variants v
         JOIN products p ON p.id = v.product_id
         WHERE v.id = $1`,
        [variantId],
      );
      if (!current) throw new NotFoundException('Variante no encontrada');

      const size = dto.size !== undefined ? normalizeSize(dto.size) : current.size;
      const color = dto.color !== undefined ? normalizeColor(dto.color) : current.color;
      if (dto.size !== undefined || dto.color !== undefined) {
        await this.assertCombinationFree(manager, current.product_id, size, color, variantId);
      }

      // Generar SKU o código toca la base: se serializa con el candado
      const missingBarcode = current.bar_code === null;
      if (dto.regenerateSku || missingBarcode) await this.lockCodes(manager);

      let sku: string | undefined;
      if (dto.sku !== undefined) {
        sku = dto.sku.toUpperCase();
        if (sku !== current.sku) await this.assertSkuFree(manager, sku, variantId);
      } else if (dto.regenerateSku) {
        sku = await this.generateSku(manager, current.product_name, size, color, variantId);
      }

      const sets: string[] = [];
      const params: unknown[] = [];
      const set = (column: string, value: unknown) => {
        params.push(value);
        sets.push(`${column} = $${params.length}`);
      };

      if (sku !== undefined && sku !== current.sku) set('sku', sku);
      if (dto.size !== undefined) set('size', size);
      if (dto.color !== undefined) set('color', color);
      if (dto.priceOverride !== undefined) set('price_override', dto.priceOverride);
      if (dto.minimumStock !== undefined) set('minimum_stock', dto.minimumStock);
      if (dto.isActive !== undefined) set('is_active', dto.isActive);
      // El código de barras nunca se cambia; solo se asigna si la variante no tenía
      if (missingBarcode) set('bar_code', await this.nextBarcode(manager));
      if (sets.length === 0) {
        throw new BadRequestException('No hay cambios que guardar');
      }
      set('last_update_at', new Date());

      params.push(variantId);
      await manager.query(
        `UPDATE variants SET ${sets.join(', ')} WHERE id = $${params.length}`,
        params,
      );
    });
    return this.getVariant(variantId);
  }

  deactivateVariant(variantId: number): Promise<AdminVariant> {
    return this.updateVariant(variantId, { isActive: false });
  }

  // ---------- Categorías ----------

  async createCategory(dto: CreateCategoryDto): Promise<ProductCategoryItem> {
    await this.assertCategoryNameFree(dto.name);
    const [row]: Row[] = await this.dataSource.query(
      `INSERT INTO product_categories (name, description)
       VALUES ($1, $2)
       RETURNING id, name, description`,
      [dto.name, cleanText(dto.description)],
    );
    return row as ProductCategoryItem;
  }

  async updateCategory(
    categoryId: number,
    dto: UpdateCategoryDto,
  ): Promise<ProductCategoryItem> {
    const [exists]: Row[] = await this.dataSource.query(
      `SELECT id FROM product_categories WHERE id = $1`,
      [categoryId],
    );
    if (!exists) throw new NotFoundException('Categoría no encontrada');
    if (dto.name !== undefined) await this.assertCategoryNameFree(dto.name, categoryId);

    const sets: string[] = [];
    const params: unknown[] = [];
    const set = (column: string, value: unknown) => {
      params.push(value);
      sets.push(`${column} = $${params.length}`);
    };
    if (dto.name !== undefined) set('name', dto.name);
    if (dto.description !== undefined) set('description', cleanText(dto.description));
    if (sets.length === 0) {
      throw new BadRequestException('No hay cambios que guardar');
    }
    set('last_update_at', new Date());

    params.push(categoryId);
    await this.dataSource.query(
      `UPDATE product_categories SET ${sets.join(', ')} WHERE id = $${params.length}`,
      params,
    );
    const [row]: Row[] = await this.dataSource.query(
      `SELECT id, name, description FROM product_categories WHERE id = $1`,
      [categoryId],
    );
    return row as ProductCategoryItem;
  }

  // ---------- helpers privados ----------

  private async getVariant(variantId: number): Promise<AdminVariant> {
    const [row]: Row[] = await this.dataSource.query(
      `${VARIANT_SELECT} WHERE iv.variant_id = $1`,
      [variantId],
    );
    return toAdminVariant(row);
  }

  /** Candado hasta el final de la transacción: nadie más genera SKU ni código a la vez. */
  private async lockCodes(manager: EntityManager): Promise<void> {
    await manager.query(`SELECT pg_advisory_xact_lock($1)`, [CODES_LOCK_KEY]);
  }

  /** Inserta la variante con SKU y código de barras generados, y registra el stock inicial. */
  private async insertVariant(
    manager: EntityManager,
    user: AuthUser,
    product: { id: number; name: string; costPrice: number },
    dto: CreateVariantDto,
  ): Promise<number> {
    const size = normalizeSize(dto.size);
    const color = normalizeColor(dto.color);

    await this.assertCombinationFree(manager, product.id, size, color);
    await this.lockCodes(manager);

    let sku: string;
    if (dto.sku) {
      sku = dto.sku.trim().toUpperCase();
      await this.assertSkuFree(manager, sku);
    } else {
      sku = await this.generateSku(manager, product.name, size, color);
    }
    const barCode = await this.nextBarcode(manager);

    const [{ id }]: Row[] = await manager.query(
      `INSERT INTO variants
         (product_id, sku, bar_code, size, color, minimum_stock, price_override)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        product.id,
        sku,
        barCode,
        size,
        color,
        dto.minimumStock ?? 0,
        dto.priceOverride ?? null,
      ],
    );

    if (dto.initialStock && dto.initialStock > 0) {
      await manager.query(
        `INSERT INTO inventory_movements
           (variant_id, type, quantity, unit_cost, description, created_by)
         VALUES ($1, 'adjustment', $2, $3, 'Stock inicial', $4)`,
        [id, dto.initialStock, product.costPrice, user.id],
      );
    }
    return id as number;
  }

  /** Siguiente código EAN-13 libre: mayor contador existente + 1, comprobado contra la base. */
  private async nextBarcode(manager: EntityManager): Promise<string> {
    const [{ next }]: Row[] = await manager.query(
      `SELECT COALESCE(MAX(substr(bar_code, 2, 11)::bigint), 0) + 1 AS next
       FROM variants
       WHERE bar_code ~ $1`,
      [BARCODE_PATTERN],
    );

    let n = Number(next);
    for (let attempt = 0; attempt < 1000; attempt++, n++) {
      const candidate = barcodeFromNumber(n);
      const [taken]: Row[] = await manager.query(
        `SELECT 1 FROM variants WHERE bar_code = $1`,
        [candidate],
      );
      if (!taken) return candidate;
    }
    throw new ConflictException('No se pudo generar un código de barras libre');
  }

  /** BLU-L, BLU-L-ROJ… y si ya existe, se agrega -2, -3… */
  private async generateSku(
    manager: EntityManager,
    productName: string,
    size: string | null,
    color: string | null,
    exceptVariantId?: number,
  ): Promise<string> {
    const clean = (text: string, max: number) =>
      text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z0-9]/g, '')
        .toUpperCase()
        .slice(0, max);

    const parts = [clean(productName, 3) || 'PRD'];
    if (size) parts.push(clean(size, 4));
    if (color) parts.push(clean(color, 3));
    const base = parts.filter(Boolean).join('-');

    for (let n = 1; n <= 50; n++) {
      const candidate = n === 1 ? base : `${base}-${n}`;
      const [taken]: Row[] = await manager.query(
        `SELECT 1 FROM variants
         WHERE upper(sku) = upper($1) AND ($2::int IS NULL OR id <> $2)`,
        [candidate, exceptVariantId ?? null],
      );
      if (!taken) return candidate;
    }
    throw new ConflictException('No se pudo generar un SKU libre: escribe uno');
  }

  private async assertSkuFree(
    manager: EntityManager,
    sku: string,
    exceptVariantId?: number,
  ): Promise<void> {
    const [taken]: Row[] = await manager.query(
      `SELECT 1 FROM variants
       WHERE upper(sku) = upper($1) AND ($2::int IS NULL OR id <> $2)`,
      [sku, exceptVariantId ?? null],
    );
    if (taken) throw new ConflictException(`El SKU ${sku} ya existe`);
  }

  private async assertCombinationFree(
    manager: EntityManager,
    productId: number,
    size: string | null,
    color: string | null,
    exceptVariantId?: number,
  ): Promise<void> {
    const [taken]: Row[] = await manager.query(
      `SELECT 1 FROM variants
       WHERE product_id = $1
         AND COALESCE(lower(size), '') = COALESCE(lower($2::text), '')
         AND COALESCE(lower(color), '') = COALESCE(lower($3::text), '')
         AND ($4::int IS NULL OR id <> $4)`,
      [productId, size, color, exceptVariantId ?? null],
    );
    if (taken) {
      throw new ConflictException(
        'Este producto ya tiene una variante con la misma talla y color',
      );
    }
  }

  private async assertCategoryExists(categoryId: number): Promise<void> {
    const [row]: Row[] = await this.dataSource.query(
      `SELECT 1 FROM product_categories WHERE id = $1`,
      [categoryId],
    );
    if (!row) throw new BadRequestException('La categoría no existe');
  }

  private async assertCategoryNameFree(
    name: string,
    exceptCategoryId?: number,
  ): Promise<void> {
    const [taken]: Row[] = await this.dataSource.query(
      `SELECT 1 FROM product_categories
       WHERE lower(name) = lower($1) AND ($2::int IS NULL OR id <> $2)`,
      [name, exceptCategoryId ?? null],
    );
    if (taken) throw new ConflictException(`Ya existe la categoría "${name}"`);
  }
}