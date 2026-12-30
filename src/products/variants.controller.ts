import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateVariantDto } from './dto/update-variant.dto';
import { ProductsAdminService } from './products-admin.service';

@Controller('variants')
export class VariantsController {
  constructor(private readonly admin: ProductsAdminService) {}

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVariantDto) {
    return this.admin.updateVariant(id, dto);
  }

  // Desactiva (no se borra)
  @Delete(':id')
  @Roles('admin')
  deactivate(@Param('id', ParseIntPipe) id: number) {
    return this.admin.deactivateVariant(id);
  }
}