import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from '@prisma/client';

export class RegisterDto {
  @IsEmail({}, { message: 'INVALID_EMAIL' })
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(6, { message: 'PASSWORD_TOO_SHORT' })
  @IsNotEmpty()
  password: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsOptional()
  role?: Role;
}
