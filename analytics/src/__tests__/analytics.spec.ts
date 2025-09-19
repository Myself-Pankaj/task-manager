import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsController } from '../lib/analytics.controller';
import { AnalyticsService } from '../lib/analytics.service';

describe('AnalyticsController', () => {
  let analyticsController: AnalyticsController;
  let analyticsService: AnalyticsService;

  const mockAnalyticsService = {
    getTaskAnalytics: jest
      .fn()
      .mockReturnValue({ totalTasks: 10, completedTasks: 5 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [
        {
          provide: AnalyticsService,
          useValue: mockAnalyticsService,
        },
      ],
    }).compile();

    analyticsController = module.get<AnalyticsController>(AnalyticsController);
    analyticsService = module.get<AnalyticsService>(AnalyticsService);
  });

  it('should be defined', () => {
    expect(analyticsController).toBeDefined();
  });

  describe('getTaskAnalytics', () => {
    it('should call analyticsService.getTaskAnalytics and return its result', () => {
      const result = analyticsController.getTaskAnalytics();
      expect(analyticsService.getTaskAnalytics).toHaveBeenCalled();
      expect(result).toEqual({ totalTasks: 10, completedTasks: 5 });
    });
  });
});
