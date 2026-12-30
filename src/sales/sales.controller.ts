import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import * as authUserInterface from '../auth/interfaces/auth-user.interface';
import { CreateSaleDto } from './dto/create-sale.dto';
import { ListSalesQueryDto } from './dto/list-sales-query.dto';
import { VoidSaleDto } from './dto/void-sale.dto';
import { SalesService } from './sales.service';

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Post()
  create(@CurrentUser() user: authUserInterface.AuthUser, @Body() dto: CreateSaleDto) {
    return this.sales.createSale(user, dto);
  }

  @Get()
  list(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Query() query: ListSalesQueryDto,
  ) {
    return this.sales.listSales(user, query);
  }

  @Get('summary')
  summary(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Query() query: ListSalesQueryDto,
  ) {
    return this.sales.getSummary(user, query);
  }

  @Get(':id')
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.sales.getSale(id);
  }

  @Post(':id/void')
  @HttpCode(200)
  voidSale(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VoidSaleDto,
  ) {
    return this.sales.voidSale(user, id, dto);
  }
}