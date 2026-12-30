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
import { Roles } from '../auth/decorators/roles.decorator';
import * as authUserInterface from '../auth/interfaces/auth-user.interface';
import { CashRegisterService } from './cash-register.service';
import { CloseShiftDto } from './dto/close-shift.dto';
import { CreateCashMovementDto } from './dto/create-cash-movement.dto';
import { ListShiftsQueryDto } from './dto/list-shifts-query.dto';
import { OpenShiftDto } from './dto/open-shift.dto';
import { VoidCashMovementDto } from './dto/void-cash-movement.dto';

@Controller('cash-register')
export class CashRegisterController {
  constructor(private readonly cashRegister: CashRegisterService) {}

  // ----- Turno actual (cualquier usuario logueado) -----

  @Get('current')
  getCurrent() {
    return this.cashRegister.getCurrentShift();
  }

  @Get('current/movements')
  getCurrentMovements() {
    return this.cashRegister.listCurrentMovements();
  }

  @Post('shifts')
  openShift(@CurrentUser() user: authUserInterface.AuthUser, @Body() dto: OpenShiftDto) {
    return this.cashRegister.openShift(user, dto);
  }

  @Post('current/close')
  @HttpCode(200)
  closeShift(@CurrentUser() user: authUserInterface.AuthUser, @Body() dto: CloseShiftDto) {
    return this.cashRegister.closeShift(user, dto);
  }

  // ----- Movimientos de caja (solo admin) -----
  // El movimiento se registra siempre sobre el único turno abierto.

  @Post('movements')
  @Roles('admin')
  createMovement(@Body() dto: CreateCashMovementDto) {
    return this.cashRegister.createMovement(dto);
  }

  @Post('movements/:id/void')
  @HttpCode(200)
  @Roles('admin')
  voidMovement(
    @CurrentUser() user: authUserInterface.AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VoidCashMovementDto,
  ) {
    return this.cashRegister.voidMovement(user, id, dto);
  }

  // ----- Historial (solo admin) -----

  @Get('shifts')
  @Roles('admin')
  listShifts(@Query() query: ListShiftsQueryDto) {
    return this.cashRegister.listShifts(query);
  }

  @Get('shifts/:id')
  @Roles('admin')
  getShift(@Param('id', ParseIntPipe) id: number) {
    return this.cashRegister.getShiftDetail(id);
  }

  @Get('shifts/:id/movements')
  @Roles('admin')
  getShiftMovements(@Param('id', ParseIntPipe) id: number) {
    return this.cashRegister.listMovements(id);
  }
}