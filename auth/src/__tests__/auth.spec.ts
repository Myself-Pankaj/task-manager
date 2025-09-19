/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../lib/guards/jwt-auth.guard';
import { RolesGuard } from '../lib/guards/roles.guard';
import { UserRole } from '@nest-app/models';
import { RequestWithUser } from '../lib/interfaces/jwt-payload.interface';

describe('Authentication Guards', () => {
  let jwtAuthGuard: JwtAuthGuard;
  let rolesGuard: RolesGuard;
  let reflector: Reflector;
  let mockExecutionContext: Partial<ExecutionContext>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    reflector = module.get<Reflector>(Reflector);
    jwtAuthGuard = new JwtAuthGuard(reflector);
    rolesGuard = new RolesGuard(reflector);

    mockExecutionContext = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn(() => ({
        getRequest: jest.fn(),
        getResponse: jest.fn(),
        getNext: jest.fn(),
      })),
    };

    jest.clearAllMocks();
  });

  describe('JwtAuthGuard', () => {
    it('should allow access to public routes', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);

      const result = jwtAuthGuard.canActivate(
        mockExecutionContext as ExecutionContext
      );

      expect(reflector.getAllAndOverride).toHaveBeenCalledWith('isPublic', [
        mockExecutionContext.getHandler
          ? mockExecutionContext.getHandler()
          : undefined,
        mockExecutionContext.getClass
          ? mockExecutionContext.getClass()
          : undefined,
      ]);
      expect(result).toBe(true);
    });

    it('should call super.canActivate for protected routes', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      const superCanActivateSpy = jest
        .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
        .mockReturnValue(true);

      jwtAuthGuard.canActivate(mockExecutionContext as ExecutionContext);

      expect(reflector.getAllAndOverride).toHaveBeenCalledWith('isPublic', [
        mockExecutionContext.getHandler?.(),
        mockExecutionContext.getClass?.(),
      ]);
      expect(superCanActivateSpy).toHaveBeenCalled();
    });

    it('should return user when handleRequest succeeds', () => {
      const mockUser = {
        id: 'user1',
        email: 'test@example.com',
        role: UserRole.USER,
      };

      const result = jwtAuthGuard.handleRequest(null, mockUser, null);

      expect(result).toEqual(mockUser);
    });

    it('should throw UnauthorizedException when user is null', () => {
      expect(() => {
        jwtAuthGuard.handleRequest(null, null, null);
      }).toThrow(UnauthorizedException);
    });

    it('should throw error when there is an error', () => {
      const error = new Error('JWT error');

      expect(() => {
        jwtAuthGuard.handleRequest(error, null, null);
      }).toThrow(error);
    });
  });

  describe('RolesGuard', () => {
    const mockUser = {
      id: 'user1',
      email: 'test@example.com',
      role: UserRole.USER,
    };

    const mockRequest: Partial<RequestWithUser> = {
      user: mockUser,
    };

    beforeEach(() => {
      mockExecutionContext.switchToHttp = jest.fn(
        () =>
          ({
            getRequest: jest.fn(() => mockRequest),
            getResponse: jest.fn(),
            getNext: jest.fn(),
          } as any)
      );
    });

    it('should allow access when no roles are required', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(null);

      const result = rolesGuard.canActivate(
        mockExecutionContext as ExecutionContext
      );

      expect(result).toBe(true);
    });

    it('should allow access when user has required role', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.USER]);

      const result = rolesGuard.canActivate(
        mockExecutionContext as ExecutionContext
      );

      expect(result).toBe(true);
    });

    it('should deny access when user does not have required role', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.ADMIN]);

      expect(() => {
        rolesGuard.canActivate(mockExecutionContext as ExecutionContext);
      }).toThrow(ForbiddenException);
    });

    it('should allow access when user has one of multiple required roles', () => {
      const adminUser = { ...mockUser, role: UserRole.ADMIN };
      mockRequest.user = adminUser;
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.ADMIN, UserRole.USER]);

      const result = rolesGuard.canActivate(
        mockExecutionContext as ExecutionContext
      );

      expect(result).toBe(true);
    });

    it('should throw ForbiddenException when user is not authenticated', () => {
      mockRequest.user = undefined;
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.USER]);

      expect(() => {
        rolesGuard.canActivate(mockExecutionContext as ExecutionContext);
      }).toThrow(ForbiddenException);
    });

    it('should throw ForbiddenException with appropriate message for missing roles', () => {
      const mockUser = {
        id: 'user1',
        email: 'test@example.com',
        role: UserRole.USER, // not ADMIN
      };
      const mockRequest: Partial<RequestWithUser> = { user: mockUser };
      mockExecutionContext.switchToHttp = jest.fn(
        () =>
          ({
            getRequest: jest.fn(() => mockRequest),
            getResponse: jest.fn(),
            getNext: jest.fn(),
          } as any)
      );
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.ADMIN]);

      expect(() => {
        rolesGuard.canActivate(mockExecutionContext as ExecutionContext);
      }).toThrow('Access denied. Required roles: ADMIN');
    });
  });

  describe('CurrentUser Decorator Logic', () => {
    it('should extract full user when no data key specified', () => {
      const mockUser = {
        id: 'user1',
        email: 'test@example.com',
        role: UserRole.USER,
      };

      // Simulating the decorator logic
      const dataKey = undefined as keyof typeof mockUser | undefined;
      const result = dataKey ? mockUser[dataKey] : mockUser;

      expect(result).toEqual(mockUser);
    });

    it('should extract specific user property when data key specified', () => {
      const mockUser = {
        id: 'user1',
        email: 'test@example.com',
        role: UserRole.USER,
      };

      // Simulating the decorator logic with 'id' key
      const dataKey = 'id' as keyof typeof mockUser;
      const result = dataKey ? mockUser[dataKey] : mockUser;

      expect(result).toBe('user1');
    });
  });
});
