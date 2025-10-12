import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { PhotoRankingService } from './photo-ranking.service';

// Submit a single photo rating
const submitPhotoRating = catchAsync(async (req, res) => {
     const user: any = req.user;
     const ratingData = req.body;

     const result = await PhotoRankingService.submitPhotoRating(user, ratingData);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.CREATED,
          message: 'Photo rating submitted successfully',
          data: result,
     });
});

// Submit batch photo ratings
const submitBatchPhotoRatings = catchAsync(async (req, res) => {
     const user: any = req.user;
     const batchData = req.body;

     const result = await PhotoRankingService.submitBatchPhotoRatings(user, batchData);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.CREATED,
          message: `Batch rating completed: ${result.successful_ratings} successful, ${result.failed_ratings} failed`,
          data: result,
     });
});

// Get photos for user to rate
const getPhotosToRate = catchAsync(async (req, res) => {
     const user: any = req.user;
     const limit = parseInt(req.query.limit as string) || 20;

     const result = await PhotoRankingService.getPhotosToRate(user, limit);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Photos to rate retrieved successfully',
          data: {
               photos: result,
               count: result.length,
          },
     });
});

// Get user's rating history
const getUserRatingHistory = catchAsync(async (req, res) => {
     const user: any = req.user;
     const page = parseInt(req.query.page as string) || 1;
     const limit = parseInt(req.query.limit as string) || 20;

     const result = await PhotoRankingService.getUserRatingHistory(user, page, limit);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Rating history retrieved successfully',
          data: result,
     });
});

// Get ratings received by user
const getUserReceivedRatings = catchAsync(async (req, res) => {
     const user: any = req.user;
     const page = parseInt(req.query.page as string) || 1;
     const limit = parseInt(req.query.limit as string) || 20;

     const result = await PhotoRankingService.getUserReceivedRatings(user, page, limit);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Received ratings retrieved successfully',
          data: result,
     });
});

// Get user's rating statistics
const getUserRatingStats = catchAsync(async (req, res) => {
     const user: any = req.user;

     const result = await PhotoRankingService.getUserRatingStats(user);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Rating statistics retrieved successfully',
          data: result,
     });
});

// Get random photos for exploration (10-20% random selection)
const getExplorationPhotos = catchAsync(async (req, res) => {
     const user: any = req.user;
     const limit = parseInt(req.query.limit as string) || 5; // Smaller limit for exploration

     // For exploration, we get completely random photos (not filtered by previous ratings)
     const result = await PhotoRankingService.getPhotosToRate(user, limit * 3); // Get more to ensure randomness

     // Shuffle and take only the requested limit
     const shuffled = result.sort(() => 0.5 - Math.random()).slice(0, limit);

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Exploration photos retrieved successfully',
          data: {
               photos: shuffled,
               count: shuffled.length,
               type: 'exploration',
          },
     });
});

// Check if user has completed cold start (20 ratings)
const checkColdStartStatus = catchAsync(async (req, res) => {
     const user: any = req.user;

     const stats = await PhotoRankingService.getUserRatingStats(user);
     const coldStartCompleted = stats.ratings_given.total_ratings >= 20;

     sendResponse(res, {
          success: true,
          statusCode: StatusCodes.OK,
          message: 'Cold start status retrieved successfully',
          data: {
               cold_start_completed: coldStartCompleted,
               ratings_given: stats.ratings_given.total_ratings,
               ratings_needed: Math.max(0, 20 - stats.ratings_given.total_ratings),
               confidence_score: stats.taste_profile.confidence_score,
          },
     });
});

export const PhotoRankingController = {
     submitPhotoRating,
     submitBatchPhotoRatings,
     getPhotosToRate,
     getUserRatingHistory,
     getUserReceivedRatings,
     getUserRatingStats,
     getExplorationPhotos,
     checkColdStartStatus,
};
