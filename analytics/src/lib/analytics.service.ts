/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Task, TaskDocument, TaskStatus } from '@nest-app/models';
@Injectable()
export class AnalyticsService {
  constructor(@InjectModel(Task.name) private taskModel: Model<TaskDocument>) {}

  async getTaskAnalytics() {
    // Get task counts per status
    const statusCounts = await this.getTaskCountsByStatus();

    // Get average completion time
    const avgCompletionTime = await this.getAverageCompletionTime();

    // Get per-user task counts
    const userTaskCounts = await this.getPerUserTaskCounts();

    return {
      statusCounts,
      averageCompletionTimeInDays: avgCompletionTime,
      userTaskCounts,
    };
  }

  private async getTaskCountsByStatus() {
    const pipeline = [
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ];

    const results = await this.taskModel.aggregate(pipeline);

    // Initialize all statuses with 0
    const statusCounts = {
      [TaskStatus.TODO]: 0,
      [TaskStatus.IN_PROGRESS]: 0,
      [TaskStatus.DONE]: 0,
    };

    // Populate with actual counts
    results.forEach((result) => {
      if (Object.values(TaskStatus).includes(result._id)) {
        statusCounts[result._id as keyof typeof statusCounts] = result.count;
      }
    });

    return statusCounts;
  }

  private async getAverageCompletionTime(): Promise<number | null> {
    const pipeline = [
      {
        $match: {
          status: TaskStatus.DONE,
          completedAt: { $exists: true, $ne: null },
          createdAt: { $exists: true, $ne: null },
        },
      },
      {
        $addFields: {
          completionTimeMs: {
            $subtract: ['$completedAt', '$createdAt'],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgCompletionTimeMs: { $avg: '$completionTimeMs' },
          count: { $sum: 1 },
        },
      },
    ];

    const results = await this.taskModel.aggregate(pipeline);

    if (results.length === 0) {
      return null;
    }

    // Convert milliseconds to days
    const avgCompletionTimeMs = results[0].avgCompletionTimeMs;
    const avgCompletionTimeDays = avgCompletionTimeMs / (1000 * 60 * 60 * 24);

    return Math.round(avgCompletionTimeDays * 100) / 100; // Round to 2 decimal places
  }

  private async getPerUserTaskCounts() {
    const pipeline: any[] = [
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$userId',
          userName: { $first: '$user.firstName' },
          email: { $first: '$user.email' },
          totalTasks: { $sum: 1 },
          todoTasks: {
            $sum: { $cond: [{ $eq: ['$status', TaskStatus.TODO] }, 1, 0] },
          },
          inProgressTasks: {
            $sum: {
              $cond: [{ $eq: ['$status', TaskStatus.IN_PROGRESS] }, 1, 0],
            },
          },
          doneTasks: {
            $sum: { $cond: [{ $eq: ['$status', TaskStatus.DONE] }, 1, 0] },
          },
        },
      },
      { $sort: { totalTasks: -1 } },
    ];

    const results = await this.taskModel.aggregate(pipeline);

    return results.map((result) => ({
      userId: result._id,
      userName: result.userName || 'Unknown User',
      email: result.email || 'No email',
      taskCounts: {
        total: result.totalTasks,
        todo: result.todoTasks,
        inProgress: result.inProgressTasks,
        done: result.doneTasks,
      },
    }));
  }
}
