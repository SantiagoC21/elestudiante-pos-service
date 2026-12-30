import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { AuthUser } from './interfaces/auth-user.interface';
import { ClientInfo } from './interfaces/client-info.interface';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { LoginHistoryService } from './login-history.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly loginHistory: LoginHistoryService,
  ) {}

  async login(username: string, password: string, client: ClientInfo) {
    const normalized = username.trim().toUpperCase();

    // addSelect trae el hash, que por select:false no viene por defecto
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.username = :username', { username: normalized })
      .getOne();

    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
      await this.loginHistory.record({
        event: 'login_failed',
        usernameAttempted: normalized,
        userId: user?.id ?? null,
        ...client,
      });
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    const payload: JwtPayload = { sub: user.id, username: user.username, role: user.role };

    await this.loginHistory.record({
      event: 'login',
      usernameAttempted: normalized,
      userId: user.id,
      ...client,
    });

    return {
      accessToken: await this.jwt.signAsync(payload),
      user: { id: user.id, name: user.name, username: user.username, role: user.role },
    };
  }

  // Logout simple: el token es stateless; aquí solo se deja constancia en el historial.
  async logout(user: AuthUser, client: ClientInfo): Promise<void> {
    await this.loginHistory.record({
      event: 'logout',
      usernameAttempted: user.username,
      userId: user.id,
      ...client,
    });
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id: userId })
      .getOne();

    if (!user) throw new UnauthorizedException();

    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new BadRequestException('La contraseña actual es incorrecta');
    }
    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException('La nueva contraseña debe ser distinta a la actual');
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await this.users.update(user.id, { passwordHash: hash });
  }
}