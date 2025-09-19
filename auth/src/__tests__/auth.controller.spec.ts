import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../lib/auth.controller';
import { AuthService } from '../lib/auth.service';
import { RegisterDto, LoginDto } from '@nest-app/models';
import { Response } from 'express';

describe('AuthController', () => {
  let controller: AuthController;
  let service: AuthService;
  let mockResponse: Partial<Response>;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    findUserById: jest.fn(),
    refreshToken: jest.fn(),
  };

  const mockUser = {
    id: 'user1',
    firstName: 'John',
    email: 'john@example.com',
    role: 'USER',
    isActive: true,
  };

  const mockAuthResult = {
    user: mockUser,
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    service = module.get<AuthService>(AuthService);

    mockResponse = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };

    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const registerDto: RegisterDto = {
        firstName: 'John',
        email: 'john@example.com',
        password: 'password123',
      };

      mockAuthService.register.mockResolvedValue(mockAuthResult);

      const result = await controller.register(
        registerDto,
        mockResponse as Response
      );

      expect(service.register).toHaveBeenCalledWith(registerDto, mockResponse);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockAuthResult);
      expect(result.message).toBe('User registered successfully');
    });

    it('should handle registration with all required fields', async () => {
      const registerDto: RegisterDto = {
        firstName: 'Jane',
        email: 'jane@example.com',
        password: 'securePassword456',
      };

      const expectedResult = {
        user: { ...mockUser, firstName: 'Jane', email: 'jane@example.com' },
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      };

      mockAuthService.register.mockResolvedValue(expectedResult);

      const result = await controller.register(
        registerDto,
        mockResponse as Response
      );

      expect(service.register).toHaveBeenCalledWith(registerDto, mockResponse);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(expectedResult);
    });
  });

  describe('login', () => {
    it('should login user successfully', async () => {
      const loginDto: LoginDto = {
        email: 'john@example.com',
        password: 'password123',
      };

      mockAuthService.login.mockResolvedValue(mockAuthResult);

      const result = await controller.login(loginDto, mockResponse as Response);

      expect(service.login).toHaveBeenCalledWith(loginDto, mockResponse);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockAuthResult);
      expect(result.message).toBe('Login successful');
    });

    it('should handle login with valid credentials', async () => {
      const loginDto: LoginDto = {
        email: 'test@example.com',
        password: 'validPassword',
      };

      const loginResult = {
        user: { ...mockUser, email: 'test@example.com' },
        accessToken: 'login-access-token',
        refreshToken: 'login-refresh-token',
      };

      mockAuthService.login.mockResolvedValue(loginResult);

      const result = await controller.login(loginDto, mockResponse as Response);

      expect(service.login).toHaveBeenCalledWith(loginDto, mockResponse);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(loginResult);
    });
  });

  describe('getProfile', () => {
    it('should return user profile successfully', async () => {
      const currentUser = { id: 'user1', role: 'USER' };
      mockAuthService.findUserById.mockResolvedValue(mockUser);

      const result = await controller.getProfile(currentUser);

      expect(service.findUserById).toHaveBeenCalledWith('user1');
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockUser);
      expect(result.message).toBe('Profile retrieved successfully');
    });

    it('should handle profile retrieval for different user', async () => {
      const currentUser = { id: 'user2', role: 'ADMIN' };
      const adminUser = {
        id: 'user2',
        firstName: 'Admin',
        email: 'admin@example.com',
        role: 'ADMIN',
        isActive: true,
      };

      mockAuthService.findUserById.mockResolvedValue(adminUser);

      const result = await controller.getProfile(currentUser);

      expect(service.findUserById).toHaveBeenCalledWith('user2');
      expect(result.success).toBe(true);
      expect(result.data).toEqual(adminUser);
    });
  });

  describe('refreshToken', () => {
    it('should refresh token successfully', async () => {
      const userId = 'user1';
      const refreshResult = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      };

      mockAuthService.refreshToken.mockResolvedValue(refreshResult);

      const result = await controller.refreshToken(userId);

      expect(service.refreshToken).toHaveBeenCalledWith(userId);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(refreshResult);
      expect(result.message).toBe('Token refreshed successfully');
    });

    it('should handle token refresh for valid user', async () => {
      const userId = 'user2';
      const newTokens = {
        accessToken: 'refreshed-access-token',
        refreshToken: 'refreshed-refresh-token',
      };

      mockAuthService.refreshToken.mockResolvedValue(newTokens);

      const result = await controller.refreshToken(userId);

      expect(service.refreshToken).toHaveBeenCalledWith(userId);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(newTokens);
    });
  });
});
