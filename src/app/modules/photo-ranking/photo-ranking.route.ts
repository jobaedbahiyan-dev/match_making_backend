import express from 'express';
import { PhotoRankingController } from './photo-ranking.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';
import validateRequest from '../../middleware/validateRequest';
import { PhotoRankingValidation } from './photo-ranking.validation';

const router = express.Router();

// Submit a single photo rating
router.post(
  '/submit-rating',
  auth(USER_ROLES.USER),
  validateRequest(PhotoRankingValidation.submitPhotoRating),
  PhotoRankingController.submitPhotoRating
);

// Submit batch photo ratings
router.post(
  '/submit-batch-ratings',
  auth(USER_ROLES.USER),
  validateRequest(PhotoRankingValidation.submitBatchPhotoRatings),
  PhotoRankingController.submitBatchPhotoRatings
);

// Get photos for user to rate
router.get(
  '/photos-to-rate',
  auth(USER_ROLES.USER),
  PhotoRankingController.getPhotosToRate
);

// Get user's rating history
router.get(
  '/rating-history',
  auth(USER_ROLES.USER),
  PhotoRankingController.getUserRatingHistory
);

// Get ratings received by user
router.get(
  '/received-ratings',
  auth(USER_ROLES.USER),
  PhotoRankingController.getUserReceivedRatings
);

// Get user's rating statistics
router.get(
  '/rating-stats',
  auth(USER_ROLES.USER),
  PhotoRankingController.getUserRatingStats
);

// Get random photos for exploration
router.get(
  '/exploration-photos',
  auth(USER_ROLES.USER),
  PhotoRankingController.getExplorationPhotos
);

// Check cold start status
router.get(
  '/cold-start-status',
  auth(USER_ROLES.USER),
  PhotoRankingController.checkColdStartStatus
);

export const PhotoRankingRoutes = router;