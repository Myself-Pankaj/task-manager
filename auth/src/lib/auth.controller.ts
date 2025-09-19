/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  Controller,
  Post,
  Body,
  Get,
  HttpCode,
  Res,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { Response } from 'express';
import { RegisterDto, LoginDto } from '@nest-app/models';
import { HttpResponseUtil } from '@nest-app/utils';
import { Public, Auth, CurrentUser } from './decorators/auth.decorators';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() registerDto: RegisterDto,
    @Res({ passthrough: true }) response: Response
  ) {
    const result = await this.authService.register(registerDto, response);
    return HttpResponseUtil.created(result, 'User registered successfully');
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) response: Response
  ) {
    const result = await this.authService.login(loginDto, response);
    return HttpResponseUtil.success(result, 'Login successful');
  }

  @Auth()
  @Get('profile')
  async getProfile(@CurrentUser() user: any) {
    const userDetails = await this.authService.findUserById(user.id);
    return HttpResponseUtil.success(
      userDetails,
      'Profile retrieved successfully'
    );
  }

  @Auth()
  @Post('refresh')
  async refreshToken(@CurrentUser('id') userId: string) {
    const result = await this.authService.refreshToken(userId);
    return HttpResponseUtil.success(result, 'Token refreshed successfully');
  }
}
