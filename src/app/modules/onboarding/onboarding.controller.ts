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

// Update user location
const updateLocation = catchAsync(async (req, res) => {
  const user: any = req.user;
  const locationData = req.body;
  
  const result = await OnboardingService.updateLocation(user, locationData);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Location updated successfully',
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

// Verify user account (email/phone)
const verifyAccount = catchAsync(async (req, res) => {
  const user: any = req.user;
  const { verification_code, verification_type } = req.body;
  
  const result = await OnboardingService.verifyAccount(user, verification_code, verification_type);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Account verified successfully',
    data: result,
  });
});

// Resend verification code
const resendVerificationCode = catchAsync(async (req, res) => {
  const user: any = req.user;
  const { verification_type } = req.body;
  
  const result = await OnboardingService.resendVerificationCode(user, verification_type);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Verification code sent successfully',
    data: result,
  });
});

// Skip onboarding step (for optional steps)
const skipOnboardingStep = catchAsync(async (req, res) => {
  const user: any = req.user;
  const { step_name } = req.body;
  
  const result = await OnboardingService.skipOnboardingStep(user, step_name);
  
  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Onboarding step skipped successfully',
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
  updateLocation,
  getOnboardingStatus,
  getOnboardingQuestions,
  verifyAccount,
  resendVerificationCode,
  skipOnboardingStep,
  getColdStartStatus,
  initializePhotoRanking
};