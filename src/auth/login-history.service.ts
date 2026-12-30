import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LoginHistoryQueryDto } from './dto/login-history-query.dto';
import { LoginEvent } from './entities/login-event.entity';
import { RecordLoginEventInput } from './interfaces/record-login-event.interface';

@Injectable()
export class LoginHistoryService {
  private readonly logger = new Logger(LoginHistoryService.name);

  constructor(
    @InjectRepository(LoginEvent) private readonly events: Repository<LoginEvent>,
  ) {}

  /**
   * Guarda un evento de acceso. NUNCA lanza error: si la escritura falla,
   * se deja constancia en el log del servidor y el login/logout sigue su curso.
   */
  async record(input: RecordLoginEventInput): Promise<void> {
    try {
      await this.events.insert({
        event: input.event,
        usernameAttempted: input.usernameAttempted.slice(0, 50),
        userId: input.userId ?? null,
        ipAddress: input.ipAddress?.slice(0, 45) ?? null,
        userAgent: input.userAgent?.slice(0, 255) ?? null,
      });
    } catch (err) {
      this.logger.error(
        `No se pudo registrar el evento "${input.event}": ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async find(query: LoginHistoryQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;

    const qb = this.events
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.user', 'u')
      .orderBy('e.createdAt', 'DESC')
      .addOrderBy('e.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.userId) qb.andWhere('e.userId = :userId', { userId: query.userId });
    if (query.event) qb.andWhere('e.event = :event', { event: query.event });
    if (query.from) {
      qb.andWhere("e.createdAt >= (CAST(CAST(:from AS date) AS timestamp) AT TIME ZONE 'America/Lima')", {
        from: query.from,
      });
    }
    if (query.to) {
      qb.andWhere(
        "e.createdAt < (CAST(CAST(:to AS date) + 1 AS timestamp) AT TIME ZONE 'America/Lima')",
        { to: query.to },
      );
    }

    const [rows, total] = await qb.getManyAndCount();

    return {
      data: rows.map((r) => ({
        id: r.id,
        event: r.event,
        userId: r.userId,
        userName: r.user?.name ?? null,
        usernameAttempted: r.usernameAttempted,
        ipAddress: r.ipAddress,
        userAgent: r.userAgent,
        createdAt: r.createdAt,
      })),
      total,
      page,
      limit,
    };
  }
}