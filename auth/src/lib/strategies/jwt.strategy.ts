import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '@nest-app/models';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { Request } from 'express';
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    @InjectModel(User.name) private userModel: Model<UserDocument>
  ) {
    super({
      // Extract JWT from both Authorization header and cookies
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(), // For API clients
        JwtStrategy.extractJWTFromCookie, // For web browsers
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') || 'heyitsmepankaj',
    });
  }
  private static extractJWTFromCookie(req: Request): string | null {
    if (req.cookies && req.cookies.access_token) {
      return req.cookies.access_token;
    }
    return null;
  }

  async validate(payload: JwtPayload) {
    const user = await this.userModel
      .findOne({ _id: payload.sub, isActive: true })
      .select('-password')
      .exec();

    if (!user) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return {
      id: (user._id as Types.ObjectId).toString(),
      email: user.email,
      role: user.role,
    };
  }
}
