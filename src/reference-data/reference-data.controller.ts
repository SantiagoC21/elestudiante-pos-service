import { Controller, Get, Query } from '@nestjs/common';
import { MovementCategoriesQueryDto } from './dto/movement-categories-query.dto';
import { ReferenceDataService } from './reference-data.service';

// Sin prefijo propio: las rutas quedan /payment-methods y /movement-categories.
// Sin @Roles: cualquier usuario logueado las necesita (cajero incluido).
@Controller()
export class ReferenceDataController {
  constructor(private readonly referenceData: ReferenceDataService) {}

  @Get('payment-methods')
  getPaymentMethods() {
    return this.referenceData.findPaymentMethods();
  }

  @Get('movement-categories')
  getMovementCategories(@Query() query: MovementCategoriesQueryDto) {
    return this.referenceData.findMovementCategories(query.type);
  }
}