import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { ClientInfo } from '../interfaces/client-info.interface';

export const RequestClient = createParamDecorator((_data: unknown, ctx: ExecutionContext): ClientInfo => {
  const req = ctx.switchToHttp().getRequest<{
    ip?: string;
    headers: Record<string, string | string[] | undefined>;
  }>();

  const ua = req.headers['user-agent'];

  return {
    // En la red local Express suele entregar "::ffff:192.168.1.20"; se quita el prefijo.
    ipAddress: req.ip ? req.ip.replace(/^::ffff:/, '') : null,
    userAgent: Array.isArray(ua) ? ua[0] : (ua ?? null),
  };
});