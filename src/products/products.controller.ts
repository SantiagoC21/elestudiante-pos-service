import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import * as authUserInterface from '../auth/interfaces/auth-user.interface';
import { BarcodeParamDto } from './dto/barcode-param.dto';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateVariantDto } from './dto/create-variant.dto';
import { ListProductsAdminQueryDto } from './dto/list-products-admin-query.dto';
import { SellableVariantsQueryDto } from './dto/sellable-variants-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsAdminService } from './products-admin.service';
import { ProductsService } from './products.service';
import { NextCodesQueryDto } from './dto/next-codes-query.dto';


@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly admin: ProductsAdminService,
  ) {}

  // ---------- Pantalla de ventas (cajero y admin) ----------

  // Grilla de la pantalla de ventas: variantes activas, con filtros opcionales.
  @Get('variants')
  findVariants(@Query() query: SellableVariantsQueryDto) {
    return this.productsService.findSellableVariants(query);
  }

  // Escaneo con lector: búsqueda exacta por código de barras.
  @Get('variants/barcode/:code')
  findByBarcode(@Param() params: BarcodeParamDto) {
    return this.productsService.findByBarcode(params.code);
  }

  // Categorías para el filtro.
  @Get('categories')
  findCategories() {
    return this.productsService.findCategories();
  }


  // Vista previa del SKU y del código de barras que se asignarían (crear / editar)
  @Get('variants/next-codes')
  @Roles('admin')
  previewCodes(@Query() query: NextCodesQueryDto) {
    return this.admin.previewCodes(query);
  }

  // ---------- Administración (solo admin) ----------

  @Get()
  @Roles('admin')
  listProducts(@Query() query: ListProductsAdminQueryDto) {
    return this.admin.listProducts(query);
  }

  @Post()
  @Roles('admin')
  createProduct(@CurrentUser() user: authUserInterface.AuthUser, @Body() dto: CreateProductDto) {
    return this.admin.createProduct(user, dto);
  }

  @Post('categories')
  @Roles('admin')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.admin.createCategory(dto);
  }

  @Patch('categories/:id')
  @Roles('admin')
  updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.admin.updateCategory(id, dto);
  }

  @Get(':id')
  @Roles('admin')
  getProduct(@Param('id', ParseIntPipe) id: number) {
    return this.admin.getProduct(id);
  }

  @Patch(':id')
  @Roles('admin')
  updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    return this.admin.updateProduct(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  deactivateProduct(@Param('id', ParseIntPipe) id: number) {
    return this.admin.deactivateProduct(id);
  }

  @Post(':id/variants')
  @Roles('admin')
  createVariant(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateVariantDto,
  ) {
    return this.admin.createVariant(user, id, dto);
  }
}