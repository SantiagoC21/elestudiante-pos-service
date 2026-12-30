import { Body, Controller, Get, HttpCode, Patch, Post, Query } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { RequestClient } from './decorators/request-client.decorator';
import { Roles } from './decorators/roles.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginHistoryQueryDto } from './dto/login-history-query.dto';
import { LoginDto } from './dto/login.dto';
import * as authUserInterface from './interfaces/auth-user.interface';
import * as clientInfoInterface from './interfaces/client-info.interface';
import { LoginHistoryService } from './login-history.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly loginHistoryService: LoginHistoryService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @RequestClient() client: clientInfoInterface.ClientInfo) {
    return this.authService.login(dto.username, dto.password, client);
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentUser() user: authUserInterface.AuthUser, @RequestClient() client: clientInfoInterface.ClientInfo) {
    await this.authService.logout(user, client);
    return { message: 'Sesión cerrada' };
  }

  @Patch('password')
  @HttpCode(200)
  async changePassword(@CurrentUser() user: authUserInterface.AuthUser, @Body() dto: ChangePasswordDto) {
    await this.authService.changePassword(user.id, dto.currentPassword, dto.newPassword);
    return { message: 'Contraseña actualizada' };
  }

  @Roles('admin')
  @Get('login-history')
  loginHistory(@Query() query: LoginHistoryQueryDto) {
    return this.loginHistoryService.find(query);
  }
}