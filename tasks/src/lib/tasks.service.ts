/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Task,
  TaskDocument,
  TaskStatus,
  CreateTaskDto,
  UserRole,
} from '@nest-app/models';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nest-app/utils';

export interface TaskFilter {
  status?: TaskStatus;
  userId?: string;
  search?: string;
  priority?: 'low' | 'medium' | 'high';
  dueDateAfter?: Date;
  dueDateBefore?: Date;
  createdAfter?: Date;
  createdBefore?: Date;
}

export interface TaskStats {
  totalTasks: number;
  tasksByStatus: {
    [key in TaskStatus]: number;
  };
  overdueTasks: number;
  tasksCreatedToday: number;
  tasksCompletedToday: number;
  averageCompletionTime: number;
  tasksByUser: Array<{
    userId: string;
    userName: string;
    totalTasks: number;
    completedTasks: number;
    completionRate: number;
  }>;
}

@Injectable()
export class TasksService {
  constructor(@InjectModel(Task.name) private taskModel: Model<TaskDocument>) {}

  async findAll(page = 1, limit = 10, filters: TaskFilter = {}) {
    if (page < 1 || limit < 1) {
      throw new BadRequestException('Page and limit must be positive numbers');
    }

    if (limit > 100) {
      throw new BadRequestException('Limit cannot exceed 100');
    }

    const skip = (page - 1) * limit;
    const query = this.buildQuery(filters);

    const [tasks, total] = await Promise.all([
      this.taskModel
        .find(query)
        .populate('userId', 'firstName lastName email')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .exec(),
      this.taskModel.countDocuments(query),
    ]);

    return {
      tasks,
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

  async findByUserId(
    userId: string,
    page = 1,
    limit = 10,
    filters: Omit<TaskFilter, 'userId'> = {}
  ) {
    if (!userId || !this.isValidObjectId(userId)) {
      throw new BadRequestException('Invalid user ID format');
    }

    const fullFilters: TaskFilter = { ...filters, userId };
    return this.findAll(page, limit, fullFilters);
  }

  async findById(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid task ID format');
    }

    const task = await this.taskModel
      .findById(id)
      .populate('userId', 'firstName email')
      .exec();

    if (!task) {
      throw new NotFoundException('Task not found', { taskId: id });
    }

    return task;
  }

  async create(createTaskDto: CreateTaskDto) {
    if (!createTaskDto.userId || !this.isValidObjectId(createTaskDto.userId)) {
      throw new BadRequestException('Invalid user ID format');
    }

    if (createTaskDto.dueDate && new Date(createTaskDto.dueDate) < new Date()) {
      throw new BadRequestException('Due date cannot be in the past');
    }

    const task = new this.taskModel({
      ...createTaskDto,
      status: createTaskDto.status || TaskStatus.TODO,
    });

    await task.save();

    return await this.taskModel
      .findById(task._id)
      .populate('userId', 'firstName email')
      .exec();
  }

  async update(id: string, updateTaskDto: Partial<CreateTaskDto>) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid task ID format');
    }

    if (updateTaskDto.userId && !this.isValidObjectId(updateTaskDto.userId)) {
      throw new BadRequestException('Invalid user ID format');
    }
    const { status, completedAt } = updateTaskDto as any;
    if (status !== undefined) {
      throw new BadRequestException(
        'Status cannot be updated through this method. Use updateStatus instead'
      );
    }
    if (completedAt !== undefined) {
      throw new BadRequestException(
        'CompletedAt field is managed automatically'
      );
    }
    if (updateTaskDto.dueDate && new Date(updateTaskDto.dueDate) < new Date()) {
      throw new BadRequestException('Due date cannot be in the past');
    }

    const task = await this.taskModel
      .findByIdAndUpdate(id, updateTaskDto, {
        new: true,
        runValidators: true,
      })
      .populate('userId', 'firstName  email')
      .exec();

    if (!task) {
      throw new NotFoundException('Task not found', { taskId: id });
    }

    return task;
  }

  async updateStatus(
    id: string,
    status: TaskStatus,
    userId: string,
    userRole: UserRole
  ) {
    if (!Object.values(TaskStatus).includes(status)) {
      throw new BadRequestException('Invalid task status');
    }

    const task = await this.findById(id);

    // Users can only update their own tasks, admins can update any task
    if (
      userRole !== UserRole.ADMIN &&
      (!task.userId || task.userId.toString() !== userId)
    ) {
      throw new ForbiddenException('You can only update your own tasks');
    }
    const updateData: any = { status };
    if (status === TaskStatus.DONE) {
      // completedAt to current date when  DONE
      updateData.completedAt = new Date();
    } else {
      updateData.completedAt = null;
    }
    return this.taskModel
      .findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      })
      .exec();
  }

  async assignTask(id: string, newUserId: string, currentUserRole: UserRole) {
    if (currentUserRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admins can reassign tasks');
    }

    if (!this.isValidObjectId(newUserId)) {
      throw new BadRequestException('Invalid user ID format');
    }

    return this.update(id, { userId: newUserId });
  }

  async remove(id: string) {
    if (!id || !this.isValidObjectId(id)) {
      throw new BadRequestException('Invalid task ID format');
    }

    const task = await this.taskModel.findByIdAndDelete(id).exec();

    if (!task) {
      throw new NotFoundException('Task not found', { taskId: id });
    }

    return task;
  }

  async searchTasks(searchTerm: string, userId?: string, limit = 20) {
    if (!searchTerm || searchTerm.trim().length < 2) {
      throw new BadRequestException(
        'Search term must be at least 2 characters long'
      );
    }

    const searchRegex = new RegExp(searchTerm.trim(), 'i');
    const query: any = {
      $or: [{ title: searchRegex }, { description: searchRegex }],
    };

    if (userId) {
      if (!this.isValidObjectId(userId)) {
        throw new BadRequestException('Invalid user ID format');
      }
      query.userId = userId;
    }

    return this.taskModel
      .find(query)
      .populate('userId', 'firstName lastName email')
      .limit(limit)
      .sort({ createdAt: -1 })
      .exec();
  }

  private buildQuery(filters: TaskFilter): any {
    const query: any = {};

    if (filters.userId) {
      query.userId = filters.userId;
    }

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.search) {
      const searchRegex = new RegExp(filters.search, 'i');
      query.$or = [{ title: searchRegex }, { description: searchRegex }];
    }

    if (filters.dueDateAfter || filters.dueDateBefore) {
      query.dueDate = {};
      if (filters.dueDateAfter) {
        query.dueDate.$gte = filters.dueDateAfter;
      }
      if (filters.dueDateBefore) {
        query.dueDate.$lte = filters.dueDateBefore;
      }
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
}
