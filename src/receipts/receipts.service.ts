import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrintingService } from '../printing/printing.service';
import { SalesService } from '../sales/sales.service';
import { StoreInfo } from './interfaces/store-info.interface';
import { renderTicketHtml } from './templates/ticket-html';
import { renderTicketEscPos } from './templates/ticket-escpos';

// Ancho físico del papel térmico
const PAPER_WIDTH_MM = 58;

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly sales: SalesService,
    private readonly printing: PrintingService,
    private readonly config: ConfigService,
  ) {}

  /** HTML del ticket de una venta (sirve para vista previa e impresión). */
  async renderSaleTicket(saleId: number): Promise<string> {
    const sale = await this.sales.getSale(saleId);
    return renderTicketHtml(sale, this.getStoreInfo());
  }

  /** El mismo PDF que recibe la impresora, para revisarlo sin imprimir. */
  async renderSaleTicketPdf(saleId: number): Promise<Buffer> {
    const html = await this.renderSaleTicket(saleId);
    return this.printing.htmlToPdf(html, PAPER_WIDTH_MM);
  }

    /** Imprime el ticket de una venta en la impresora de recibos (ESC/POS, fuente de la impresora). */
  async printSaleTicket(saleId: number): Promise<{ printer: string }> {
    const sale = await this.sales.getSale(saleId);
    const printer = this.config.getOrThrow<string>('PRINTER_RECEIPT_NAME');

    const data = renderTicketEscPos(sale, this.getStoreInfo(), {
      columns: Number(this.config.get('PRINTER_RECEIPT_COLUMNS') ?? 32),
      cut: this.config.get('PRINTER_RECEIPT_CUT') === 'true',
    });

    await this.printing.printRaw(data, printer);
    return { printer };
  }

  private getStoreInfo(): StoreInfo {
    return {
      name: this.config.getOrThrow<string>('STORE_NAME'),
      ruc: this.config.getOrThrow<string>('STORE_RUC'),
      address: this.config.get<string>('STORE_ADDRESS') ?? null,
      phone: this.config.get<string>('STORE_PHONE') ?? null,
      footer:
        this.config.get<string>('TICKET_FOOTER') ?? 'Gracias por su compra',
    };
  }



}