/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { UsersService, UserFilter } from './users.service';
import { CreateUserDto, UserRole } from '@nest-app/models';
import { HttpResponseUtil, NotFoundException } from '@nest-app/utils';
import { Auth, CurrentUser } from '@nest-app/auth';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Admin only - Get all users with filters and pagination
  @Auth(UserRole.ADMIN)
  @Get()
  async findAll(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 10,
    @Query('search') search?: string,
    @Query('role') role?: UserRole,
    @Query('isActive') isActive?: string,
    @Query('createdAfter') createdAfter?: string,
    @Query('createdBefore') createdBefore?: string
  ) {
    const filters: UserFilter = {
      ...(search && { search }),
      ...(role && { role }),
      ...(isActive !== undefined && { isActive: isActive === 'true' }),
      ...(createdAfter && { createdAfter: new Date(createdAfter) }),
      ...(createdBefore && { createdBefore: new Date(createdBefore) }),
    };

    const result = await this.usersService.findAll(page, limit, filters);
    return HttpResponseUtil.success(result, 'Users retrieved successfully');
  }

  // Any authenticated user can get their own profile
  @Auth()
  @Get('me')
  async getMyProfile(@CurrentUser('id') userId: string) {
    if (!userId) {
      throw new NotFoundException('User not found');
    }

    const user = await this.usersService.findById(userId);
    return HttpResponseUtil.success(user, 'Profile retrieved successfully');
  }

  // Any authenticated user can update their own profile
  @Auth()
  @Put('me')
  async updateMyProfile(
    @CurrentUser('id') userId: string,
    @Body()
    updateData: { firstName?: string; email?: string }
  ) {
    const user = await this.usersService.updateProfile(userId, updateData);
    return HttpResponseUtil.updated(user, 'Profile updated successfully');
  }

  // Any authenticated user can change their own password
  @Auth()
  @Put('me/password')
  async changeMyPassword(
    @CurrentUser('id') userId: string,
    @Body() passwordData: { currentPassword: string; newPassword: string }
  ) {
    const result = await this.usersService.changePassword(
      userId,
      passwordData.currentPassword,
      passwordData.newPassword
    );
    return HttpResponseUtil.success(result, 'Password changed successfully');
  }

  // Admin only - Get user by ID
  @Auth(UserRole.ADMIN)
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const user = await this.usersService.findById(id);
    return HttpResponseUtil.success(user, 'User retrieved successfully');
  }

  // Admin only - Create new user
  @Auth(UserRole.ADMIN)
  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    const user = await this.usersService.create(createUserDto);
    return HttpResponseUtil.created(user, 'User created successfully');
  }

  // Admin only - Update any user
  @Auth(UserRole.ADMIN)
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: Partial<CreateUserDto>
  ) {
    const user = await this.usersService.update(id, updateUserDto);
    return HttpResponseUtil.updated(user, 'User updated successfully');
  }

  // Admin only - Update user role
  @Auth(UserRole.ADMIN)
  @Put(':id/role')
  async updateRole(
    @Param('id') id: string,
    @Body('role') role: UserRole,
    @CurrentUser() currentUser: any
  ) {
    const user = await this.usersService.updateRole(id, role, currentUser.role);
    return HttpResponseUtil.updated(user, 'User role updated successfully');
  }

  // Admin only - Activate user  means making is active status true
  @Auth(UserRole.ADMIN)
  @Put(':id/activate')
  async activate(@Param('id') id: string) {
    const user = await this.usersService.activate(id);
    return HttpResponseUtil.updated(user, 'User activated successfully');
  }

  // Admin only - Soft delete user means making is active status false
  @Auth(UserRole.ADMIN)
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.usersService.remove(id);
    return HttpResponseUtil.deleted('User deleted successfully');
  }

  // Admin only - Hard delete user (permanent)
  @Auth(UserRole.ADMIN)
  @Delete(':id/permanent')
  async hardDelete(@Param('id') id: string) {
    await this.usersService.hardDelete(id);
    return HttpResponseUtil.deleted('User permanently deleted');
  }
}
