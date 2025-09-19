/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test, TestingModule } from '@nestjs/testing';
import { TasksController } from '../lib/task.controller';
import { TasksService } from '../lib/tasks.service';
import { CreateTaskDto, TaskStatus, UserRole } from '@nest-app/models';
import { ForbiddenException, BadRequestException } from '@nest-app/utils';

describe('TasksController', () => {
  let controller: TasksController;
  let service: TasksService;

  const mockTasksService = {
    findAll: jest.fn(),
    findByUserId: jest.fn(),
    findById: jest.fn(),
    searchTasks: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateStatus: jest.fn(),
    assignTask: jest.fn(),
    remove: jest.fn(),
  };

  const mockTask = {
    id: '1',
    title: 'Test Task',
    description: 'Test Description',
    status: TaskStatus.IN_PROGRESS,
    userId: 'user1',
    dueDate: new Date(),
    createdAt: new Date(),
  };

  const mockUser = {
    id: 'user1',
    role: UserRole.USER,
  };

  const mockAdmin = {
    id: 'admin1',
    role: UserRole.ADMIN,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TasksController],
      providers: [
        {
          provide: TasksService,
          useValue: mockTasksService,
        },
      ],
    }).compile();

    controller = module.get<TasksController>(TasksController);
    service = module.get<TasksService>(TasksService);

    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all tasks for admin user', async () => {
      const mockResult = {
        data: [mockTask],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };
      mockTasksService.findAll.mockResolvedValue(mockResult);

      const result = await controller.findAll(
        1,
        10,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        mockAdmin
      );

      expect(service.findAll).toHaveBeenCalledWith(1, 10, {});
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
    });

    it('should return only user tasks for regular user', async () => {
      const mockResult = {
        data: [mockTask],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };
      mockTasksService.findByUserId.mockResolvedValue(mockResult);

      const result = await controller.findAll(
        1,
        10,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        mockUser
      );

      expect(service.findByUserId).toHaveBeenCalledWith('user1', 1, 10, {});
      expect(result.success).toBe(true);
    });

    it('should apply filters when provided', async () => {
      const mockResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      };
      mockTasksService.findAll.mockResolvedValue(mockResult);

      await controller.findAll(
        1,
        10,
        TaskStatus.IN_PROGRESS,
        'test',
        'user1',
        undefined,
        undefined,
        undefined,
        undefined,
        mockAdmin
      );

      expect(service.findAll).toHaveBeenCalledWith(1, 10, {
        status: TaskStatus.IN_PROGRESS,
        search: 'test',
        userId: 'user1',
      });
    });
  });

  describe('getMyTasks', () => {
    it('should return current user tasks', async () => {
      const mockResult = {
        data: [mockTask],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };
      mockTasksService.findByUserId.mockResolvedValue(mockResult);

      const result = await controller.getMyTasks('user1', 1, 10);

      expect(service.findByUserId).toHaveBeenCalledWith('user1', 1, 10, {});
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
    });
  });

  describe('searchTasks', () => {
    it('should search tasks for admin (all tasks)', async () => {
      const mockTasks = [mockTask];
      mockTasksService.searchTasks.mockResolvedValue(mockTasks);

      const result = await controller.searchTasks('test', 20, mockAdmin);

      expect(service.searchTasks).toHaveBeenCalledWith('test', undefined, 20);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockTasks);
    });

    it('should search tasks for user (only their tasks)', async () => {
      const mockTasks = [mockTask];
      mockTasksService.searchTasks.mockResolvedValue(mockTasks);

      const result = await controller.searchTasks('test', 20, mockUser);

      expect(service.searchTasks).toHaveBeenCalledWith('test', 'user1', 20);
      expect(result.success).toBe(true);
    });
  });

  describe('findOne', () => {
    it('should return task for admin', async () => {
      mockTasksService.findById.mockResolvedValue(mockTask);

      const result = await controller.findOne('1', mockAdmin);

      expect(service.findById).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockTask);
    });

    it('should return task for task owner', async () => {
      mockTasksService.findById.mockResolvedValue(mockTask);

      const result = await controller.findOne('1', mockUser);

      expect(result.success).toBe(true);
    });

    it('should throw ForbiddenException for non-owner user', async () => {
      const otherUserTask = { ...mockTask, userId: 'user2' };
      mockTasksService.findById.mockResolvedValue(otherUserTask);

      await expect(controller.findOne('1', mockUser)).rejects.toThrow(
        ForbiddenException
      );
    });
  });

  describe('create', () => {
    it('should create task for regular user', async () => {
      const createTaskDto: CreateTaskDto = {
        title: 'New Task',
        description: 'New Description',
        status: TaskStatus.IN_PROGRESS,
        dueDate: new Date().toISOString(),
      };
      const expectedTask = { ...mockTask, ...createTaskDto, userId: 'user1' };
      mockTasksService.create.mockResolvedValue(expectedTask);

      const result = await controller.create(createTaskDto, mockUser);

      expect(createTaskDto.userId).toBe('user1');
      expect(service.create).toHaveBeenCalledWith(createTaskDto);
      expect(result.success).toBe(true);
    });

    it('should create task for admin with specified userId', async () => {
      const createTaskDto: CreateTaskDto = {
        title: 'New Task',
        description: 'New Description',
        status: TaskStatus.IN_PROGRESS,
        userId: 'user2',
        dueDate: new Date().toISOString(),
      };
      mockTasksService.create.mockResolvedValue({
        ...mockTask,
        ...createTaskDto,
      });

      const result = await controller.create(createTaskDto, mockAdmin);

      expect(createTaskDto.userId).toBe('user2');
      expect(result.success).toBe(true);
    });
  });

  describe('update', () => {
    it('should update task for owner', async () => {
      const updateDto = { title: 'Updated Title' };
      const updatedTask = { ...mockTask, ...updateDto };
      mockTasksService.findById.mockResolvedValue(mockTask);
      mockTasksService.update.mockResolvedValue(updatedTask);

      const result = await controller.update('1', updateDto, mockUser);

      expect(service.update).toHaveBeenCalledWith('1', updateDto);
      expect(result.success).toBe(true);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      const otherUserTask = { ...mockTask, userId: 'user2' };
      mockTasksService.findById.mockResolvedValue(otherUserTask);

      await expect(
        controller.update('1', { title: 'Updated' }, mockUser)
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException when trying to update status', async () => {
      mockTasksService.findById.mockResolvedValue(mockTask);

      await expect(
        controller.update('1', { status: TaskStatus.DONE }, mockUser)
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when trying to update completedAt', async () => {
      mockTasksService.findById.mockResolvedValue(mockTask);

      await expect(
        controller.update(
          '1',
          { completedAt: new Date().toISOString() },
          mockUser
        )
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateStatus', () => {
    it('should update task status', async () => {
      const updatedTask = { ...mockTask, status: TaskStatus.DONE };
      mockTasksService.updateStatus.mockResolvedValue(updatedTask);

      const result = await controller.updateStatus(
        '1',
        TaskStatus.DONE,
        mockUser
      );

      expect(service.updateStatus).toHaveBeenCalledWith(
        '1',
        TaskStatus.DONE,
        'user1',
        UserRole.USER
      );
      expect(result.success).toBe(true);
    });

    it('should throw BadRequestException for missing status', async () => {
      await expect(
        controller.updateStatus('1', undefined as any, mockUser)
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid status', async () => {
      await expect(
        controller.updateStatus('1', 'INVALID_STATUS' as TaskStatus, mockUser)
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('assignTask', () => {
    it('should assign task to user (admin only)', async () => {
      const assignedTask = { ...mockTask, userId: 'user2' };
      mockTasksService.assignTask.mockResolvedValue(assignedTask);

      const result = await controller.assignTask('1', 'user2', mockAdmin);

      expect(service.assignTask).toHaveBeenCalledWith(
        '1',
        'user2',
        UserRole.ADMIN
      );
      expect(result.success).toBe(true);
    });
  });

  describe('remove', () => {
    it('should delete task for admin', async () => {
      mockTasksService.findById.mockResolvedValue(mockTask);
      mockTasksService.remove.mockResolvedValue(undefined);

      const result = await controller.remove('1', mockAdmin);

      expect(service.remove).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
    });

    it('should delete task for owner', async () => {
      mockTasksService.findById.mockResolvedValue(mockTask);
      mockTasksService.remove.mockResolvedValue(undefined);

      const result = await controller.remove('1', mockUser);

      expect(service.remove).toHaveBeenCalledWith('1');
      expect(result.success).toBe(true);
    });

    it('should throw ForbiddenException for non-owner user', async () => {
      const otherUserTask = { ...mockTask, userId: 'user2' };
      mockTasksService.findById.mockResolvedValue(otherUserTask);

      await expect(controller.remove('1', mockUser)).rejects.toThrow(
        ForbiddenException
      );
    });
  });
});
