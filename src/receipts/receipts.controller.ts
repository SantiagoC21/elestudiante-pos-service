import {
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { ReceiptsService } from './receipts.service';

// Comparte el prefijo /sales con SalesController.
@Controller('sales')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get(':id/ticket.pdf')
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'inline; filename="ticket.pdf"')
  async getTicketPdf(@Param('id', ParseIntPipe) id: number) {
    return new StreamableFile(await this.receipts.renderSaleTicketPdf(id));
  }

  // Imprime (o reimprime) el ticket en la impresora de recibos.
  @Post(':id/print')
  @HttpCode(200)
  async printTicket(@Param('id', ParseIntPipe) id: number) {
    const { printer } = await this.receipts.printSaleTicket(id);
    return { printed: true, printer };
  }
}