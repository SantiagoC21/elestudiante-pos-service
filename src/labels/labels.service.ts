import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface LabelVariant {
  variantId: number;
  sku: string;
  productName: string;
  size: string | null;
  price: number | null;
  barCode: string;
  isActive: boolean;
  stock: number;
}

@Injectable()
export class LabelsService {
  constructor(private readonly dataSource: DataSource) {}

  findVariants(ids?: number[]): Promise<LabelVariant[]> {
    const params: unknown[] = [];
    let where = 'v.bar_code IS NOT NULL';
    if (ids && ids.length > 0) {
      params.push(ids);
      where += ' AND v.id = ANY($1::int[])';
    }

    return this.dataSource.query(
      `
      SELECT v.id                                          AS "variantId",
             v.sku                                         AS "sku",
             p.name                                        AS "productName",
             v.size                                        AS "size",
             COALESCE(v.price_override, p.base_price)::float8 AS "price",
             v.bar_code                                    AS "barCode",
             v.is_active                                   AS "isActive",
             COALESCE(s.stock, 0)::int                     AS "stock"
      FROM variants v
      JOIN products p ON p.id = v.product_id
      LEFT JOIN v_variant_stock s ON s.variant_id = v.id
      WHERE ${where}
      ORDER BY p.name, v.id
      `,
      params,
    );
  }
}