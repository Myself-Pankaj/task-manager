/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole, CreateUserDto } from '@nest-app/models';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nest-app/utils';
import * as bcrypt from 'bcrypt';
import { UserStats } from './interfaces/user.interfaces';
export interface UserFilter {
  search?: string;
  role?: UserRole;
  isActive?: boolean;
  createdAfter?: Date;
  createdBefore?: Date;
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findAll(page = 1, limit = 10, filters: UserFilter = {}) {
    if (page < 1 || limit < 1) {
      throw new BadRequestException('Page and limit must be positive numbers');
    }

    if (limit > 100) {
      throw new BadRequestException('Limit cannot exceed 100');
    }

    const skip = (page - 1) * limit;
    const query = this.buildQuery(filters);

    const [users, total] = await Promise.all([
      this.userModel
        .find(query)
        .select('-password')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .exec(),
      this.userModel.countDocuments(query),
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
      filters: filters,
    };
  }

  async findById(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    const user = await this.userModel.findById(id).select('-password').exec();

    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    return user;
  }

  async findByEmail(email: string) {
    if (!email || !this.isValidEmail(email)) {
      throw new BadRequestException('Invalid email format');
    }

    const user = await this.userModel
      .findOne({ email: email.toLowerCase() })
      .select('-password')
      .exec();

    if (!user) {
      throw new NotFoundException('User not found', { email });
    }

    return user;
  }

  async findByEmailWithPassword(email: string) {
    if (!email || !this.isValidEmail(email)) {
      throw new BadRequestException('Invalid email format');
    }

    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async create(createUserDto: CreateUserDto) {
    if (!createUserDto.email) {
      throw new BadRequestException('Email is required');
    }
    createUserDto.email = createUserDto.email.toLowerCase();

    // Check if user already exists
    const existingUser = await this.userModel
      .findOne({ email: createUserDto.email })
      .exec();

    if (existingUser) {
      throw new ConflictException('User with this email already exists', {
        email: createUserDto.email,
      });
    }

    if (!createUserDto.password) {
      throw new BadRequestException('Password is required');
    }
    // Hash password
    const hashedPassword = await bcrypt.hash(createUserDto.password, 12);

    // Create user
    const user = new this.userModel({
      ...createUserDto,
      password: hashedPassword,
      role: createUserDto.role || UserRole.USER,
    });

    await user.save();

    // Return user without password
    const { password, ...result } = user.toObject();
    return result;
  }

  async update(id: string, updateUserDto: Partial<CreateUserDto>) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    // Normalize email if provided
    if (updateUserDto.email) {
      updateUserDto.email = updateUserDto.email.toLowerCase();

      // Check for email conflicts
      const existingUser = await this.userModel
        .findOne({ email: updateUserDto.email, _id: { $ne: id } })
        .exec();

      if (existingUser) {
        throw new ConflictException('User with this email already exists', {
          email: updateUserDto.email,
        });
      }
    }

    // Hash password if provided
    if (updateUserDto.password) {
      if (updateUserDto.password.length < 6) {
        throw new BadRequestException(
          'Password must be at least 6 characters long'
        );
      }
      updateUserDto.password = await bcrypt.hash(updateUserDto.password, 12);
    }

    const user = await this.userModel
      .findByIdAndUpdate(id, updateUserDto, {
        new: true,
        runValidators: true,
      })
      .select('-password')
      .exec();

    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    return user;
  }

  async updateProfile(
    id: string,
    updateData: { firstName?: string; lastName?: string; email?: string }
  ) {
    const allowedFields = {
      firstName: updateData.firstName,
      email: updateData.email,
    };

    (['firstName', 'email'] as const).forEach(
      (key) => allowedFields[key] === undefined && delete allowedFields[key]
    );

    return this.update(id, allowedFields);
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string
  ) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException(
        'New password must be at least 6 characters long'
      );
    }

    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );
    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 12);

    // Update password
    await this.userModel
      .findByIdAndUpdate(id, {
        password: hashedNewPassword,
      })
      .exec();

    return { message: 'Password updated successfully' };
  }

  async deactivate(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    const user = await this.userModel
      .findByIdAndUpdate(id, { isActive: false }, { new: true })
      .select('-password')
      .exec();

    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    return user;
  }

  async activate(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    const user = await this.userModel
      .findByIdAndUpdate(id, { isActive: true }, { new: true })
      .select('-password')
      .exec();

    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    return user;
  }

  async remove(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    // Soft delete - just mark as inactive
    const user = await this.userModel
      .findByIdAndUpdate(id, { isActive: false }, { new: true })
      .exec();

    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    return user;
  }

  async hardDelete(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid user ID format');
    }

    const user = await this.userModel.findByIdAndDelete(id).exec();

    if (!user) {
      throw new NotFoundException('User not found', { userId: id });
    }

    return user;
  }

  async updateRole(id: string, role: UserRole, currentUserRole: UserRole) {
    if (currentUserRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admins can update user roles');
    }

    if (!Object.values(UserRole).includes(role)) {
      throw new BadRequestException('Invalid role');
    }

    return this.update(id, { role });
  }

  private buildQuery(filters: UserFilter): any {
    const query: any = {};

    if (filters.role) {
      query.role = filters.role;
    }

    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive;
    }

    if (filters.search) {
      const searchRegex = new RegExp(filters.search, 'i');
      query.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { email: searchRegex },
      ];
    }

    if (filters.createdAfter || filters.createdBefore) {
      query.createdAt = {};
      if (filters.createdAfter) {
        query.createdAt.$gte = filters.createdAfter;
      }
      if (filters.createdBefore) {
        query.createdAt.$lte = filters.createdBefore;
      }
    }

    return query;
  }

  private isValidObjectId(id: string): boolean {
    return /^[0-9a-fA-F]{24}$/.test(id);
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}
