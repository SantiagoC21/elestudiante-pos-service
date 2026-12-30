import { LoginEventType } from '../entities/login-event.entity';

export interface RecordLoginEventInput {
  event: LoginEventType;
  usernameAttempted: string;
  userId?: number | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}