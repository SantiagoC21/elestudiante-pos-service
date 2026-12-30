import { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL entrega las columnas numeric como texto ("150.50").
 * Este transformer las convierte a number al leer y respeta los null.
 */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) =>
    value === null || value === undefined ? null : Number(value),
};


