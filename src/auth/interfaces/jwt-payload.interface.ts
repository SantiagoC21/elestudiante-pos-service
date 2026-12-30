export interface JwtPayload {
  sub: number; // id del usuario (nombre estándar de JWT para "subject")
  username: string;
  role: string;
}