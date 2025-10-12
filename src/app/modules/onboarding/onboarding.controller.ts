import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { OnboardingService } from './onboarding.service';

// Get onboarding status
const getOnboardingStatus = catchAsync(async (req, res) => {
     const user: any = req.user;

     const result = await OnboardingService.getOnboardingStatus(user);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Onboarding status retrieved successfully',
          data: result,
     });
});

// Get user's cold start status for photo rankings
const getColdStartStatus = catchAsync(async (req, res) => {
     const user: any = req.user;

     const result = await OnboardingService.getColdStartStatus(user);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Cold start status retrieved successfully',
          data: result,
     });
});

// Initialize user for photo ranking system
const initializePhotoRanking = catchAsync(async (req, res) => {
     const user: any = req.user;

     const result = await OnboardingService.initializePhotoRanking(user);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Photo ranking system initialized successfully',
          data: result,
     });
});

export const OnboardingController = {
     getOnboardingStatus,
     getColdStartStatus,
     initializePhotoRanking,
};
