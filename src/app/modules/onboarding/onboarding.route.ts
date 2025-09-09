import express from 'express';
import { OnboardingController } from './onboarding.controller';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middleware/auth';



const router = express.Router();


// Get onboarding status
router.get(
  '/status',
  auth(USER_ROLES.USER),
  OnboardingController.getOnboardingStatus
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