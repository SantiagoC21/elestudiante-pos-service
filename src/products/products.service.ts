import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Paginated } from '../common/interfaces/paginated.interface';
import { SellableVariantsQueryDto } from './dto/sellable-variants-query.dto';
import { ProductCategoryItem, SellableVariant } from './interfaces/sellable-variant.interface';

// Fila tal como sale de la vista (snake_case; numeric llega como texto)
interface SellableVariantRow {
  variant_id: number;
  sku: string;
  bar_code: string | null;
  product_id: number;
  product_name: string;
  category_id: number;
  category_name: string;
  size: string | null;
  color: string | null;
  price: string;
  stock: number;
  minimum_stock: number;
  is_active: boolean;
}

const COLUMNS = `variant_id, sku, bar_code, product_id, product_name, category_id,
                 category_name, size, color, price, stock, minimum_stock, is_active`;

                 // Escapa % y _ para que se busquen como texto y no como comodines
const escapeLike = (s: string): string => s.replace(/[\\%_]/g, '\\$&');

@Injectable()
export class ProductsService {
  constructor(private readonly dataSource: DataSource) {}

  /** Grilla de la pantalla de ventas: solo variantes activas, con filtros opcionales. */
    /** Grilla de la pantalla de ventas: solo variantes activas, con filtros opcionales. */
  async findSellableVariants(query: SellableVariantsQueryDto): Promise<Paginated<SellableVariant>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 100;

    const where: string[] = ['is_active = true'];
    const params: unknown[] = [];

    if (query.categoryId) {
      params.push(query.categoryId);
      where.push(`category_id = $${params.length}`);
    }

    // Cada palabra escrita debe coincidir con alguna columna ("buzo 6", "buzo azul")
    const tokens = (query.search ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 5);
    for (const token of tokens) {
      const escaped = escapeLike(token);
      params.push(`%${escaped}%`);
      const like = `$${params.length}`;
      params.push(escaped);
      const exact = `$${params.length}`;
      where.push(
        `(unaccent(product_name) ILIKE unaccent(${like})
          OR sku ILIKE ${like}
          OR bar_code ILIKE ${like}
          OR unaccent(COALESCE(color, '')) ILIKE unaccent(${like})
          OR size ILIKE ${exact})`,
      );
    }

    const whereSql = where.join(' AND ');

    const [{ total }] = await this.dataSource.query<{ total: number }[]>(
      `SELECT COUNT(*)::int AS total FROM v_sellable_variants WHERE ${whereSql}`,
      params,
    );

    // Con búsqueda activa, primero los productos cuyo nombre EMPIEZA con lo escrito
    const dataParams: unknown[] = [...params];
    let orderSql = 'product_name, variant_id';
    if (tokens.length > 0) {
      dataParams.push(`${escapeLike(tokens[0])}%`);
      orderSql = `(unaccent(product_name) ILIKE unaccent($${dataParams.length})) DESC, product_name, variant_id`;
    }
    dataParams.push(limit, (page - 1) * limit);

    const rows = await this.dataSource.query<SellableVariantRow[]>(
      `SELECT ${COLUMNS}
         FROM v_sellable_variants
        WHERE ${whereSql}
        ORDER BY ${orderSql}
        LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return { data: rows.map((r) => this.toSellableVariant(r)), total, page, limit };
  }

  /** Búsqueda EXACTA por código de barras (lector). 404 si no existe o está inactivo. */
  async findByBarcode(code: string): Promise<SellableVariant> {
    const rows = await this.dataSource.query<SellableVariantRow[]>(
      `SELECT ${COLUMNS} FROM v_sellable_variants WHERE bar_code = $1 AND is_active = true`,
      [code],
    );
    if (rows.length === 0) {
      throw new NotFoundException(`No hay un producto activo con el código de barras ${code}`);
    }
    return this.toSellableVariant(rows[0]);
  }

  /** Categorías para el filtro de la pantalla. */
  findCategories(): Promise<ProductCategoryItem[]> {
    return this.dataSource.query<ProductCategoryItem[]>(
      `SELECT id, name, description FROM product_categories ORDER BY name`,
    );
  }

  private toSellableVariant(r: SellableVariantRow): SellableVariant {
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
      stock: r.stock,
      minimumStock: r.minimum_stock,
      isActive: r.is_active,
    };
  }
}