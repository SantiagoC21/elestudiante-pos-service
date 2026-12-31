# POS El Estudiante — Backend

API del punto de venta de MULTISERVICIOS EL ESTUDIANTE (NestJS + TypeORM + PostgreSQL): autenticación, ventas, caja, inventario, productos, recibos y etiquetas.

El frontend está en [elestudiante-pos-web](https://github.com/SantiagoC21/elestudiante-pos-web).

## Requisitos

- Node.js (versión LTS reciente) y npm
- PostgreSQL (se desarrolló con la 18.4) con la base de datos ya creada
- Windows, si se van a imprimir recibos o etiquetas: el envío a la impresora usa PowerShell y las colas de impresión de Windows

## Cómo correrlo

```bash
npm install
cp .env.example .env     # o crea el archivo .env a mano (ver abajo)
npm run start:dev
```

La API queda en `http://localhost:3000` (o el puerto de `PORT`). Se puede comprobar con `GET /health`.

## Base de datos

El proyecto **no crea ni modifica tablas** (`synchronize: false`). La base debe existir antes, con el esquema, las vistas, el catálogo y los usuarios cargados desde los scripts SQL.

> Scripts SQL: _(indicar aquí dónde están o agregarlos al repo, por ejemplo en `database/`)_

Vistas que el código consulta y que deben existir:

`v_variant_stock`, `v_sellable_variants`, `v_inventory_variants`, `v_inventory_movements`, `v_products_admin`, `v_sales_overview`, `v_sale_lines`, `v_sale_payments`, `v_cash_movements_detail`, `v_shift_overview`, `v_shift_summary`, `v_shift_payment_totals`.

Los usuarios (admin y cajero) se crean directamente en la base de datos, con la contraseña cifrada con `crypt` de pgcrypto.

## Variables de entorno (`.env`)

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_HOST` | Sí | Servidor de PostgreSQL (ej. `localhost`) |
| `DATABASE_PORT` | Sí | Puerto (ej. `5432`) |
| `DATABASE_USER` | Sí | Usuario de la base |
| `DATABASE_PASSWORD` | Sí | Contraseña |
| `DATABASE_NAME` | Sí | Nombre de la base (ej. `elestudiante_pos`) |
| `JWT_SECRET` | Sí | Clave para firmar los tokens |
| `JWT_EXPIRES_IN` | No | Duración del token (por defecto `8h`) |
| `PORT` | No | Puerto de la API (por defecto `3000`) |
| `STORE_NAME` | Para recibos | Nombre de la tienda en el ticket |
| `STORE_RUC` | Para recibos | RUC en el ticket |
| `STORE_ADDRESS` | No | Dirección en el ticket |
| `STORE_PHONE` | No | Teléfono en el ticket |
| `TICKET_FOOTER` | No | Pie del ticket (por defecto "Gracias por su compra") |
| `PRINTER_RECEIPT_NAME` | Para recibos | Nombre de la cola de Windows de recibos (ej. `MP-POS58`) |
| `PRINTER_RECEIPT_COLUMNS` | No | Columnas del ticket (por defecto `32`) |
| `PRINTER_RECEIPT_CUT` | No | `true` si la impresora tiene cortador |
| `PRINTER_NAME` | Para etiquetas | Nombre de la cola de Windows de etiquetas (ej. `LABEL`) |

El archivo `.env` no se sube a git.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run start:dev` | Desarrollo con recarga automática |
| `npm run build` | Compila a `dist/` |
| `npm run start:prod` | Corre lo compilado (`node dist/main`) |
| `npm test` | Pruebas con Jest |
| `npm run label:print --