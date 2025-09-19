import { UserRole } from '@nest-app/models';

export interface UserStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  usersByRole: {
    [key in UserRole]: number;
  };
  recentRegistrations: number;
}
