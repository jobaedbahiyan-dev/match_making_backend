import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { DashboardService } from './dashboard.service';

const getAnalysisStats = catchAsync(async (req, res) => {
     const stats = await DashboardService.getAnalysisStats();
     sendResponse(res, {
          success: true,
          statusCode: 200,
          message: 'Dashboard analysis retrieved successfully',
          data: stats,
     });
});

const getMonthlyUserStatistics = catchAsync(async (req, res) => {
     const stats = await DashboardService.getMonthlyUserStatistics(req.query);
     sendResponse(res, {
          success: true,
          statusCode: 200,
          message: 'Dashboard analysis retrieved successfully',
          data: stats,
     });
});

const getMonthlyMatchStatistics = catchAsync(async (req, res) => {
     const stats = await DashboardService.getMonthlyMatchStatistics(req.query);
     sendResponse(res, {
          success: true,
          statusCode: 200,
          message: 'Dashboard analysis retrieved successfully',
          data: stats,
     });
});

export const DashboardController = {
     getAnalysisStats,
     getMonthlyUserStatistics,
     getMonthlyMatchStatistics,
};
