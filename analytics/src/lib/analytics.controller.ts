import { Controller, Get } from '@nestjs/common';
import { Auth } from '@nest-app/auth';
import { UserRole } from '@nest-app/models';
import { AnalyticsService } from './analytics.service';
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}
  @Auth(UserRole.ADMIN)
  @Get('tasks')
  getTaskAnalytics() {
    return this.analyticsService.getTaskAnalytics();
  }
}
