import { Module } from '@nestjs/common';
import { PrintingModule } from '../printing/printing.module';
import { SalesModule } from '../sales/sales.module';
import { ReceiptsController } from './receipts.controller';
import { ReceiptsService } from './receipts.service';

@Module({
  imports: [SalesModule, PrintingModule],
  controllers: [ReceiptsController],
  providers: [ReceiptsService],
})
export class ReceiptsModule {}