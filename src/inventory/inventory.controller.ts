import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import * as authUserInterface from '../auth/interfaces/auth-user.interface';
import { CreateAdjustmentDto } from './dto/create-adjustment.dto';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { ListInventoryQueryDto } from './dto/list-inventory-query.dto';
import { ListMovementsQueryDto } from './dto/list-movements-query.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('variants')
  listVariants(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Query() query: ListInventoryQueryDto,
  ) {
    return this.inventory.listVariants(user, query);
  }

  @Get('low-stock')
  lowStock(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Query() query: ListInventoryQueryDto,
  ) {
    return this.inventory.listVariants(user, query, true);
  }

  @Get('summary')
  summary(@CurrentUser() user: authUserInterface.AuthUser) {
    return this.inventory.getSummary(user);
  }

  @Get('movements')
  @Roles('admin')
  listMovements(@Query() query: ListMovementsQueryDto) {
    return this.inventory.listMovements(query);
  }

  @Post('purchases')
  @Roles('admin')
  createPurchase(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Body() dto: CreatePurchaseDto,
  ) {
    return this.inventory.createPurchase(user, dto);
  }

  @Post('adjustments')
  @Roles('admin')
  createAdjustment(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Body() dto: CreateAdjustmentDto,
  ) {
    return this.inventory.createAdjustment(user, dto);
  }
}