import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
} from 'class-validator';
import { UserRole } from '../schemas/user.schema';

export class RegisterDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  password!: string;

  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;
}
export class AuthResponseDto {
  access_token!: string;
  user!: {
    id: string;
    email: string;
    firstName: string;

    role: UserRole;
    lastLoginAt: Date;
  };
  tokenType!: string;
  expiresIn!: number;
}
export class LoginDto {
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
