import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from '../lib/users.controller';
import { UsersService } from '../lib/users.service';
import { CreateUserDto, UserRole } from '@nest-app/models';
import { NotFoundException } from '@nest-app/utils';

describe('UsersController', () => {
  let controller: UsersController;
  let service: UsersService;

  const mockUsersService = {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateProfile: jest.fn(),
    changePassword: jest.fn(),
    updateRole: jest.fn(),
    activate: jest.fn(),
    remove: jest.fn(),
    hardDelete: jest.fn(),
  };

  const mockUser = {
    id: '1',
    firstName: 'John',
    email: 'john@example.com',
    role: UserRole.USER,
    isActive: true,
    createdAt: new Date(),
  };

  const mockAdmin = {
    id: '2',
    firstName: 'Admin',
    email: 'admin@example.com',
    role: UserRole.ADMIN,
    isActive: true,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get<UsersService>(UsersService);

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all users with pagination', async () => {
      const mockResult = {
        data: [mockUser],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };
      mockUsersService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(1, 10);

      expect(service.findAll).toHaveBeenCalledWith(1, 10, {});
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
    });

    it('should apply filters when provided', async () => {
      const mockResult = {
        data: [mockUser],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };
      mockUsersService.findAll.mockResolvedValue(mockResult);

      await controller.findAll(1, 10, 'john', UserRole.USER, 'true');

      expect(service.findAll).toHaveBeenCalledWith(1, 10, {
        search: 'john',
        role: UserRole.USER,
        isActive: true,
      });
    });
  });

  describe('getMyProfile', () => {
    it('should return current user profile', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);

      const result = await controller.getMyProfile('1');

      expect(service.findById).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockUser);
    });

    it('should throw NotFoundException when userId is not provided', async () => {
      await expect(controller.getMyProfile('')).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('updateMyProfile', () => {
    it('should update current user profile', async () => {
      const updateData = { firstName: 'Jane', email: 'jane@example.com' };
      const updatedUser = { ...mockUser, ...updateData };
      mockUsersService.updateProfile.mockResolvedValue(updatedUser);

      const result = await controller.updateMyProfile('1', updateData);

      expect(service.updateProfile).toHaveBeenCalledWith('1', updateData);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(updatedUser);
    });
  });

  describe('changeMyPassword', () => {
    it('should change user password successfully', async () => {
      const passwordData = {
        currentPassword: 'oldPassword',
        newPassword: 'newPassword',
      };
      mockUsersService.changePassword.mockResolvedValue({ success: true });

      const result = await controller.changeMyPassword('1', passwordData);

      expect(service.changePassword).toHaveBeenCalledWith(
        '1',
        'oldPassword',
        'newPassword'
      );
      expect(result.success).toBe(true);
    });
  });

  describe('findOne', () => {
    it('should return user by id', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);

      const result = await controller.findOne('1');

      expect(service.findById).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockUser);
    });
  });

  describe('create', () => {
    it('should create new user', async () => {
      const createUserDto: CreateUserDto = {
        firstName: 'New User',
        email: 'newuser@example.com',
        password: 'password123',
        role: UserRole.USER,
      };
      mockUsersService.create.mockResolvedValue(mockUser);

      const result = await controller.create(createUserDto);

      expect(service.create).toHaveBeenCalledWith(createUserDto);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockUser);
    });
  });

  describe('update', () => {
    it('should update user by id', async () => {
      const updateData = { firstName: 'Updated Name' };
      const updatedUser = { ...mockUser, ...updateData };
      mockUsersService.update.mockResolvedValue(updatedUser);

      const result = await controller.update('1', updateData);

      expect(service.update).toHaveBeenCalledWith('1', updateData);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(updatedUser);
    });
  });

  describe('updateRole', () => {
    it('should update user role', async () => {
      const updatedUser = { ...mockUser, role: UserRole.ADMIN };
      mockUsersService.updateRole.mockResolvedValue(updatedUser);

      const result = await controller.updateRole(
        '1',
        UserRole.ADMIN,
        mockAdmin
      );

      expect(service.updateRole).toHaveBeenCalledWith(
        '1',
        UserRole.ADMIN,
        UserRole.ADMIN
      );
      expect(result.success).toBe(true);
      expect(result.data).toEqual(updatedUser);
    });
  });

  describe('activate', () => {
    it('should activate user', async () => {
      const activatedUser = { ...mockUser, isActive: true };
      mockUsersService.activate.mockResolvedValue(activatedUser);

      const result = await controller.activate('1');

      expect(service.activate).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
      expect(result.data).toEqual(activatedUser);
    });
  });

  describe('remove', () => {
    it('should soft delete user', async () => {
      mockUsersService.remove.mockResolvedValue(undefined);

      const result = await controller.remove('1');

      expect(service.remove).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
      expect(result.message).toBe('User deleted successfully');
    });
  });

  describe('hardDelete', () => {
    it('should permanently delete user', async () => {
      mockUsersService.hardDelete.mockResolvedValue(undefined);

      const result = await controller.hardDelete('1');

      expect(service.hardDelete).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
      expect(result.message).toBe('User permanently deleted');
    });
  });
});
