import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { OnboardingService } from './onboarding.service';

// Complete user onboarding process
const completeOnboarding = catchAsync(async (req, res) => {
  const user: any = req.user;
  const onboardingData = req.body;
  
  const result = await OnboardingService.completeOnboarding(user, onboardingData);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Onboarding completed successfully',
    data: result,
  });
});

// Update onboarding answers
const updateOnboardingAnswers = catchAsync(async (req, res) => {
  const user: any = req.user;
  const answers = req.body;
  
  const result = await OnboardingService.updateOnboardingAnswers(user, answers);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Onboarding answers updated successfully',
    data: result,
  });
});

// Upload profile photos
const uploadProfilePhotos = catchAsync(async (req, res) => {
  const user: any = req.user;
  const files = req.files as Express.Multer.File[];
  
  if (!files || files.length === 0) {
    return sendResponse(res, {
      success: false,
      statusCode: StatusCodes.BAD_REQUEST,
      message: 'No photos uploaded',
    });
  }
  
  const result = await OnboardingService.uploadProfilePhotos(user, files);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Profile photos uploaded successfully',
    data: result,
  });
});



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

// Get onboarding questions
const getOnboardingQuestions = catchAsync(async (req, res) => {
  const result = await OnboardingService.getOnboardingQuestions();
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Onboarding questions retrieved successfully',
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
  completeOnboarding,
  updateOnboardingAnswers,
  uploadProfilePhotos,
  getOnboardingStatus,
  getOnboardingQuestions,
  getColdStartStatus,
  initializePhotoRanking
};