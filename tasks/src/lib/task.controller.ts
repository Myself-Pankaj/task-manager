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
import { TasksService, TaskFilter } from './tasks.service';
import { CreateTaskDto, TaskStatus, UserRole } from '@nest-app/models';
import {
  HttpResponseUtil,
  ForbiddenException,
  BadRequestException,
} from '@nest-app/utils';
import { Auth, CurrentUser } from '@nest-app/auth';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  // Get tasks based on user role
  @Auth()
  @Get()
  async findAll(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 10,
    @Query('status') status?: TaskStatus,
    @Query('search') search?: string,
    @Query('userId') userId?: string,
    @Query('dueDateAfter') dueDateAfter?: string,
    @Query('dueDateBefore') dueDateBefore?: string,
    @Query('createdAfter') createdAfter?: string,
    @Query('createdBefore') createdBefore?: string,
    @CurrentUser() user?: any
  ) {
    const filters: TaskFilter = {
      ...(status && { status }),
      ...(search && { search }),
      ...(dueDateAfter && { dueDateAfter: new Date(dueDateAfter) }),
      ...(dueDateBefore && { dueDateBefore: new Date(dueDateBefore) }),
      ...(createdAfter && { createdAfter: new Date(createdAfter) }),
      ...(createdBefore && { createdBefore: new Date(createdBefore) }),
    };

    let result;

    if (user.role === UserRole.ADMIN) {
      // Admin can see all tasks, optionally filter by userId
      if (userId) {
        filters.userId = userId;
      }
      result = await this.tasksService.findAll(page, limit, filters);
    } else {
      // Users can only see their own tasks
      result = await this.tasksService.findByUserId(
        user.id,
        page,
        limit,
        filters
      );
    }

    return HttpResponseUtil.success(result, 'Tasks retrieved successfully');
  }

  // Get current user's tasks
  @Auth()
  @Get('my-tasks')
  async getMyTasks(
    @CurrentUser('id') userId: string,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 10,
    @Query('status') status?: TaskStatus,
    @Query('search') search?: string
  ) {
    const filters: TaskFilter = {
      ...(status && { status }),
      ...(search && { search }),
    };

    const result = await this.tasksService.findByUserId(
      userId,
      page,
      limit,
      filters
    );
    return HttpResponseUtil.success(
      result,
      'Your tasks retrieved successfully'
    );
  }

  // Search tasks
  @Auth()
  @Get('search')
  async searchTasks(
    @Query('q') searchTerm: string,
    @Query('limit', ParseIntPipe) limit = 20,
    @CurrentUser() user: any
  ) {
    const userId = user.role === UserRole.ADMIN ? undefined : user.id;
    const tasks = await this.tasksService.searchTasks(
      searchTerm,
      userId,
      limit
    );
    return HttpResponseUtil.success(tasks, 'Tasks found');
  }

  // Get specific task
  @Auth()
  @Get(':id')
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    const task = await this.tasksService.findById(id);

    // Users can only see their own tasks, admins can see any task
    if (
      user.role !== UserRole.ADMIN &&
      (!task.userId || task.userId.toString() !== user.id)
    ) {
      throw new ForbiddenException('You can only view your own tasks');
    }

    return HttpResponseUtil.success(task, 'Task retrieved successfully');
  }

  // Create new task
  @Auth()
  @Post()
  async create(@Body() createTaskDto: CreateTaskDto, @CurrentUser() user: any) {
    if (user.role !== UserRole.ADMIN) {
      createTaskDto.userId = user.id;
    } else if (!createTaskDto.userId) {
      //make task id in name of admin if not provided
      createTaskDto.userId = user.id;
    }

    const task = await this.tasksService.create(createTaskDto);
    return HttpResponseUtil.created(task, 'Task created successfully');
  }

  // Update task
  @Auth()
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateTaskDto: Partial<CreateTaskDto>,
    @CurrentUser() user: any
  ) {
    const existingTask = await this.tasksService.findById(id);
    const currentUserId = user.id.toString();
    const taskUserId = existingTask.userId?.toString();

    if (
      user.role !== UserRole.ADMIN &&
      (!taskUserId || taskUserId !== currentUserId)
    ) {
      throw new ForbiddenException('You can only update your own tasks');
    }
    if (updateTaskDto.status !== undefined) {
      throw new BadRequestException(
        'Status cannot be updated through this route. Use /tasks/:id/status instead'
      );
    }
    if (updateTaskDto.completedAt !== undefined) {
      throw new BadRequestException(
        'CompletedAt field is managed automatically and cannot be updated directly'
      );
    }
    const task = await this.tasksService.update(id, updateTaskDto);
    return HttpResponseUtil.updated(task, 'Task updated successfully');
  }

  // Update task status
  @Auth()
  @Put(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: TaskStatus,
    @CurrentUser() user: any
  ) {
    if (!status) {
      throw new BadRequestException('Status is required');
    }
    if (!Object.values(TaskStatus).includes(status)) {
      throw new BadRequestException('Invalid task status');
    }
    const task = await this.tasksService.updateStatus(
      id,
      status,
      user.id,
      user.role
    );
    return HttpResponseUtil.updated(task, 'Task status updated successfully');
  }

  // Admin only - Assign task to different user
  @Auth(UserRole.ADMIN)
  @Put(':id/assign')
  async assignTask(
    @Param('id') id: string,
    @Body('userId') userId: string,
    @CurrentUser() user: any
  ) {
    const task = await this.tasksService.assignTask(id, userId, user.role);
    return HttpResponseUtil.updated(task, 'Task assigned successfully');
  }

  // Delete task
  @Auth()
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    const existingTask = await this.tasksService.findById(id);

    // Users can only delete their own tasks, admins can delete any task
    if (
      user.role !== UserRole.ADMIN &&
      (!existingTask.userId || existingTask.userId.toString() !== user.id)
    ) {
      throw new ForbiddenException('You can only delete your own tasks');
    }

    await this.tasksService.remove(id);
    return HttpResponseUtil.deleted('Task deleted successfully');
  }
}
