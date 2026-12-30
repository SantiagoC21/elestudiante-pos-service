import { SaleFull } from '../../sales/interfaces/sale-view.interface';
import { StoreInfo } from '../interfaces/store-info.interface';

const STORE_TIME_ZONE = 'America/Lima';

// Ancho imprimible de una impresora de 58 mm (el papel mide 58, pero la
// cabeza imprime unos 48). Si el ticket sale cortado o con mucho margen,
// se ajusta solo este valor.
const PRINTABLE_WIDTH_MM = 48;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const money = (amount: number): string => `S/ ${amount.toFixed(2)}`;

// dd/MM/yyyy HH:mm en hora de Lima
const formatDate = (date: Date): string =>
  new Date(date)
    .toLocaleString('es-PE', {
      timeZone: STORE_TIME_ZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    .replace(',', '');

export function renderTicketHtml(sale: SaleFull, store: StoreInfo): string {
  const lines = sale.lines
    .map((line) => {
      const name = [
        line.productName,
        line.size,
        line.color !== 'None' ? line.color : null,
      ]
        .filter(Boolean)
        .join(' ');

      return `
      <div class="item">
        <div>${escapeHtml(name)}</div>
        <div class="row">
          <span>${line.quantity} x ${money(line.unitPrice)}</span>
          <span>${money(line.amount)}</span>
        </div>
      </div>`;
    })
    .join('');

  const payments = sale.payments
    .map(
      (p) => `
      <div class="row">
        <span>${escapeHtml(p.methodName)}</span>
        <span>${money(p.amount)}</span>
      </div>`,
    )
    .join('');

  const customer = sale.customerDoc
    ? `
    <div>Cliente: ${escapeHtml(sale.customerName ?? '-')}</div>
    <div>${sale.customerDocType}: ${escapeHtml(sale.customerDoc)}</div>`
    : '';

  const voided =
    sale.status === 'voided'
      ? `<div class="voided">*** ANULADO ***</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Ticket ${escapeHtml(sale.saleNumber)}</title>
<style>
  @page { margin: 0; }
  * { box-sizing: border-box; }
  body {
    width: ${PRINTABLE_WIDTH_MM}mm;
    margin: 0 auto;
    padding: 2mm 0 6mm;
    font-family: Arial, 'Segoe UI', Helvetica, sans-serif;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.3;
    color: #000;
    background: #fff;
  }
  /* Vista previa en pantalla: simula el rollo sobre fondo gris */
  @media screen {
    html { background: #ddd; }
    body { margin: 12px auto; padding: 3mm 2mm; box-shadow: 0 0 6px rgba(0,0,0,.3); }
  }
  .center { text-align: center; }
  .bold { font-weight: 900; }
  .title { font-size: 15px; font-weight: 900; text-align: center; margin: 2px 0; }
  .sep { border-top: 2px dashed #000; margin: 5px 0; }
  .row { display: flex; justify-content: space-between; gap: 4px; }
  .item { margin-bottom: 4px; }
  .total { font-size: 16px; font-weight: 900; }
  .voided { text-align: center; font-size: 16px; font-weight: 900; border: 3px solid #000; padding: 2px; margin: 4px 0; }
  .small { font-size: 11px; }
</style>
</head>
<body>
  <div class="center bold">${escapeHtml(store.name)}</div>
  <div class="center">RUC ${escapeHtml(store.ruc)}</div>
  ${store.address ? `<div class="center small">${escapeHtml(store.address)}</div>` : ''}
  ${store.phone ? `<div class="center small">Tel. ${escapeHtml(store.phone)}</div>` : ''}

  <div class="sep"></div>
  <div class="title">TICKET DE VENTA</div>
  ${sale.documentNumber ? `<div class="center bold">${escapeHtml(sale.documentNumber)}</div>` : ''}
  ${voided}
  <div class="sep"></div>

  <div>Venta: ${escapeHtml(sale.saleNumber)}</div>
  <div>Fecha: ${formatDate(sale.saleDate)}</div>
  <div>Atendió: ${escapeHtml(sale.sellerName)}</div>
  ${customer}

  <div class="sep"></div>
  ${lines}
  <div class="sep"></div>

  <div class="row"><span>Base imponible</span><span>${money(sale.baseAmount)}</span></div>
  <div class="row"><span>IGV</span><span>${money(sale.igvAmount)}</span></div>
  <div class="row total"><span>TOTAL</span><span>${money(sale.total)}</span></div>

  <div class="sep"></div>
  ${payments}

  <div class="sep"></div>
  <div class="center small">No válido como comprobante de pago</div>
  <div class="center bold" style="margin-top:4px">${escapeHtml(store.footer)}</div>
</body>
</html>`;
}