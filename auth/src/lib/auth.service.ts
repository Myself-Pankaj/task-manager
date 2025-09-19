/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  AuthResponseDto,
  LoginDto,
  RegisterDto,
  User,
  UserDocument,
  UserRole,
} from '@nest-app/models';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { Response } from 'express';
@Injectable()
export class AuthService {
  private readonly jwtExpiresIn: number;

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private jwtService: JwtService,
    private configService: ConfigService
  ) {
    this.jwtExpiresIn = parseInt(
      this.configService.get<string>('JWT_EXPIRES_IN') || '3600'
    );
  }
  private setTokenCookie(response: Response, token: string) {
    const isProduction = this.configService.get('NODE_ENV') === 'production';

    response.cookie('access_token', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000,
    });
  }
  async register(
    registerDto: RegisterDto,
    response: Response
  ): Promise<AuthResponseDto> {
    // Check if user already exists
    const existingUser = await this.userModel
      .findOne({ email: registerDto.email })
      .exec();

    if (existingUser) {
      throw new ConflictException(
        `User with ${registerDto.email} email already exists`
      );
    }

    try {
      // Hashing password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(
        registerDto.password,
        saltRounds
      );

      // Createing a user
      const user = new this.userModel({
        ...registerDto,
        password: hashedPassword,
        role: registerDto.role || UserRole.USER,
      });

      const savedUser = await user.save();

      const payload: JwtPayload = {
        sub: (savedUser._id as Types.ObjectId).toString(),
        email: savedUser.email,
        role: savedUser.role,
      };

      const access_token = this.jwtService.sign(payload);

      // Update last login
      await this.userModel.findByIdAndUpdate(savedUser._id, {
        lastLoginAt: new Date(),
      });
      this.setTokenCookie(response, access_token);
      return {
        access_token,
        user: {
          id: (savedUser._id as Types.ObjectId).toString(),
          email: savedUser.email,
          firstName: savedUser.firstName,
          role: savedUser.role,
          lastLoginAt: new Date(),
        },
        tokenType: 'Bearer',
        expiresIn: this.jwtExpiresIn,
      };
    } catch (error: any) {
      if (error.code === 11000) {
        throw new ConflictException('User with this email already exists');
      }
      throw error;
    }
  }

  async login(
    loginDto: LoginDto,
    response: Response
  ): Promise<AuthResponseDto> {
    const user = await this.userModel
      .findOne({ email: loginDto.email, isActive: true })
      .exec();

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: JwtPayload = {
      sub: (user._id as Types.ObjectId).toString(),
      email: user.email,
      role: user.role,
    };

    const access_token = this.jwtService.sign(payload);

    this.setTokenCookie(response, access_token);

    const updatedUser = await this.userModel.findByIdAndUpdate(
      user._id,
      { lastLoginAt: new Date() },
      { new: true }
    );

    return {
      access_token,
      user: {
        id: (user._id as Types.ObjectId).toString(),
        email: user.email,
        firstName: user.firstName,

        role: user.role,
        lastLoginAt: updatedUser?.lastLoginAt || new Date(),
      },
      tokenType: 'Bearer',
      expiresIn: this.jwtExpiresIn,
    };
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userModel.findOne({ email, isActive: true }).exec();

    if (user && (await bcrypt.compare(password, user.password))) {
      const { password: _, ...result } = user.toObject();
      return result;
    }
    return null;
  }

  async findUserById(id: string): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ _id: id, isActive: true })
      .select('-password')
      .exec();
  }

  async refreshToken(userId: string): Promise<{ access_token: string }> {
    const user = await this.findUserById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const payload: JwtPayload = {
      sub: (user._id as Types.ObjectId).toString(),
      email: user.email,
      role: user.role,
    };

    return {
      access_token: this.jwtService.sign(payload),
    };
  }
}
