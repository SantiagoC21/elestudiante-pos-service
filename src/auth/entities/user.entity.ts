import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  username: string;

  // select: false → al consultar un usuario, el hash NO viene a menos que se pida a propósito.
  // Así no se filtra por accidente en una respuesta.
  @Column({ name: 'password_hash', select: false })
  passwordHash: string;

  @Column()
  role: string;

  @Column({ name: 'is_active' })
  isActive: boolean;
}