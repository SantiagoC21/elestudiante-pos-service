import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryMovement } from '../inventory/entities/inventory-movement.entity';
import { Payment } from './entities/payment.entity';
import { SaleDetail } from './entities/sale-detail.entity';
import { SaleDocument } from './entities/sale-document.entity';
import { Sale } from './entities/sale.entity';
import { SalesService } from './sales.service';
import { SalesController } from './sales.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Sale,
      SaleDetail,
      Payment,
      SaleDocument,
      InventoryMovement,
    ]),
  ],
  providers: [SalesService],
  controllers: [SalesController],
  exports: [SalesService],
})
export class SalesModule {}