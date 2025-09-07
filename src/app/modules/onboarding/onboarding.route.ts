import express from 'express';
import { OnboardingController } from './onboarding.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';
import validateRequest from '../../middleware/validateRequest';
import { OnboardingValidation } from './onboarding.validation';
import fileUploadHandler from '../../middleware/fileUploadHandler';

const router = express.Router();

// Complete onboarding process
router.post(
  '/complete',
  auth(USER_ROLES.USER),
  validateRequest(OnboardingValidation.completeOnboarding),
  OnboardingController.completeOnboarding
);

// Update onboarding answers
router.patch(
  '/answers',
  auth(USER_ROLES.USER),
  validateRequest(OnboardingValidation.updateOnboardingAnswers),
  OnboardingController.updateOnboardingAnswers
);

// Upload profile photos
router.post(
  '/photos',
  auth(USER_ROLES.USER),
  fileUploadHandler(),
  OnboardingController.uploadProfilePhotos
);

// Update location
router.patch(
  '/location',
  auth(USER_ROLES.USER),
  validateRequest(OnboardingValidation.updateLocation),
  OnboardingController.updateLocation
);

// Get onboarding status
router.get(
  '/status',
  auth(USER_ROLES.USER),
  OnboardingController.getOnboardingStatus
);

// Get onboarding questions
router.get(
  '/questions',
  OnboardingController.getOnboardingQuestions
);

// Verify account
router.post(
  '/verify',
  auth(USER_ROLES.USER),
  validateRequest(OnboardingValidation.verifyAccount),
  OnboardingController.verifyAccount
);

// Resend verification code
router.post(
  '/resend-code',
  auth(USER_ROLES.USER),
  validateRequest(OnboardingValidation.resendVerificationCode),
  OnboardingController.resendVerificationCode
);

// Skip onboarding step
router.post(
  '/skip-step',
  auth(USER_ROLES.USER),
  validateRequest(OnboardingValidation.skipOnboardingStep),
  OnboardingController.skipOnboardingStep
);

// Get cold start status
router.get(
  '/cold-start-status',
  auth(USER_ROLES.USER),
  OnboardingController.getColdStartStatus
);

// Initialize photo ranking
router.post(
  '/initialize-photo-ranking',
  auth(USER_ROLES.USER),
  OnboardingController.initializePhotoRanking
);

export const OnboardingRoutes = router;