/* eslint-disable @typescript-eslint/no-explicit-any */
import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { HttpResponseUtil } from '@nest-app/utils';
import { Auth, CurrentUser, Public } from '@nest-app/auth';
import { UserRole } from '@nest-app/models';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  //Gaurd testing endpoints
  @Public()
  @Get()
  getHealth() {
    return {
      status: 'OK',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }
  @Public()
  @Get('public')
  getPublicEndpoint() {
    return HttpResponseUtil.success(
      { message: 'This is a public endpoint' },
      'Public endpoint accessed'
    );
  }
  @Auth()
  @Get('protected')
  getProtectedEndpoint(@CurrentUser() user: any) {
    return HttpResponseUtil.success(
      {
        message: 'This is a protected endpoint',
        user: user,
      },
      'Protected endpoint accessed'
    );
  }
  @Auth(UserRole.USER) // Only USER role can access
  @Get('user-only')
  getUserOnlyEndpoint(@CurrentUser() user: any) {
    return HttpResponseUtil.success(
      { message: 'This endpoint is for users only', userId: user.id },
      'User endpoint accessed'
    );
  }
  @Auth(UserRole.ADMIN) // Only ADMIN role can access
  @Get('admin-only')
  getAdminOnlyEndpoint(@CurrentUser() user: any) {
    return HttpResponseUtil.success(
      { message: 'This endpoint is for admins only', adminId: user.id },
      'Admin endpoint accessed'
    );
  }
  @Auth(UserRole.USER, UserRole.ADMIN) // Both USER and ADMIN can access
  @Get('user-or-admin')
  getUserOrAdminEndpoint(@CurrentUser() user: any) {
    return HttpResponseUtil.success(
      {
        message: 'This endpoint is for users or admins',
        user: user,
        role: user.role,
      },
      'User or admin endpoint accessed'
    );
  }
}
