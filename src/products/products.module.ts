import { Module } from '@nestjs/common';
import { ProductsAdminService } from './products-admin.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { VariantsController } from './variants.controller';


@Module({
  controllers: [ProductsController, VariantsController],
  providers: [ProductsService, ProductsAdminService],
  exports: [ProductsService],
})
export class ProductsModule {}