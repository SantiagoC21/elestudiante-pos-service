import { EscPosBuilder } from '../../printing/escpos';
import type { SalesService } from '../../sales/sales.service';
import type { StoreInfo } from '../interfaces/store-info.interface';

// Mismo tipo que devuelve getSale, para no duplicar la definición
type SaleDetail = Awaited<ReturnType<SalesService['getSale']>>;

export interface EscPosTicketOptions {
  // Caracteres por línea: 32 en papel de 58 mm con la fuente normal
  columns: number;
  // Cortar el papel al final (solo si la impresora tiene cortador)
  cut: boolean;
}

const money = (value: number | string): string => Number(value).toFixed(2);

function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let rest = word;
    // Palabra más larga que la línea: se parte
    while (rest.length > width) {
      if (current) {
        out.push(current);
        current = '';
      }
      out.push(rest.slice(0, width));
      rest = rest.slice(width);
    }
    if (!current) current = rest;
    else if (current.length + 1 + rest.length <= width) current += ` ${rest}`;
    else {
      out.push(current);
      current = rest;
    }
  }
  if (current) out.push(current);
  return out;
}

// Texto a la izquierda y valor a la derecha, en una sola línea
function pair(left: string, right: string, width: number): string {
  const room = Math.max(width - right.length - 1, 0);
  const l = left.length > room ? left.slice(0, room) : left;
  return l + ' '.repeat(Math.max(width - l.length - right.length, 1)) + right;
}

function formatDate(value: Date | string): string {
  return new Date(value)
    .toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    .replace(',', '');
}

export function renderTicketEscPos(
  sale: SaleDetail,
  store: StoreInfo,
  { columns, cut }: EscPosTicketOptions,
): Buffer {
  const w = columns;
  const rule = '-'.repeat(w);
  const b = new EscPosBuilder();

  // ── Cabecera ──
  b.align('center').bold(true);
  wrap(store.name.toUpperCase(), w).forEach((l) => b.line(l));
  b.bold(false);
  b.line(`RUC: ${store.ruc}`);
  if (store.address) wrap(store.address, w).forEach((l) => b.line(l));
  if (store.phone) b.line(`Tel: ${store.phone}`);
  b.line(rule);
  b.bold(true).line('TICKET DE VENTA').bold(false);
  b.line('No válido como').line('comprobante de pago');
  if (String(sale.status) === 'voided') {
    b.bold(true).line('*** VENTA ANULADA ***').bold(false);
  }
  b.align('left').line(rule);

  // ── Datos de la venta ──
  const docLabel = String(sale.documentType) === 'factura' ? 'Factura' : 'Boleta';
  b.line(pair('Venta', String(sale.saleNumber), w));
  b.line(pair(docLabel, String(sale.documentNumber), w));
  b.line(pair('Fecha', formatDate(sale.saleDate), w));
  b.line(pair('Cajero', String(sale.sellerName), w));
  if (sale.customerDoc) {
    b.line(`${sale.customerDocType ?? 'Doc'}: ${sale.customerDoc}`);
    if (sale.customerName) wrap(String(sale.customerName), w).forEach((l) => b.line(l));
  }
  b.line(rule);

  // ── Líneas ──
  for (const item of sale.lines.filter((l) => String(l.status) === 'active')) {
    const hasColor = item.color && !/^none$/i.test(String(item.color));
    const detail = [
      item.productName,
      item.size ? `T.${item.size}` : '',
      hasColor ? item.color : '',
    ]
      .filter(Boolean)
      .join(' ');
    wrap(detail, w).forEach((l) => b.line(l));
    b.line(pair(`  ${item.quantity} x ${money(item.unitPrice)}`, money(item.amount), w));
  }
  b.line(rule);

  // ── Totales ──
  b.line(pair('Op. gravada', money(sale.baseAmount), w));
  b.line(pair('IGV (18%)', money(sale.igvAmount), w));
  b.bold(true).doubleHeight(true);
  b.line(pair('TOTAL', `S/ ${money(sale.total)}`, w));
  b.doubleHeight(false).bold(false);
  b.line(rule);

  // ── Pagos ──
  for (const payment of sale.payments) {
    b.line(pair(`Pago ${payment.methodName}`, money(payment.amount), w));
  }
  b.line(rule);

  // ── Pie ──
  b.align('center');
  wrap(store.footer, w).forEach((l) => b.line(l));
  b.align('left');

  b.feed(4);
  if (cut) b.cut();
  return b.build();
}