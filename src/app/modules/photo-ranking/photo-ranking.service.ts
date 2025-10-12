import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import AppError from '../../../errors/AppError';
import { User } from '../user/user.model';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { ICreatePhotoFeedback, IBatchPhotoFeedback } from '../photo-feedback/photo-feedback.interface';
import { Types } from 'mongoose';

// Submit a single photo rating
const submitPhotoRating = async (user: JwtPayload, payload: ICreatePhotoFeedback) => {
     const viewerId = new Types.ObjectId(user.id);
     const candidateId = new Types.ObjectId(payload.candidate_id);

     // Validate that candidate exists
     const candidate = await User.findById(candidateId);
     if (!candidate) {
          throw new AppError(StatusCodes.NOT_FOUND, 'Candidate user not found');
     }

     // Prevent self-rating
     if (viewerId.equals(candidateId)) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Users cannot rate themselves');
     }

     // Convert boolean responses to numbers
     const attractiveness = payload.attractiveness ? 1 : 0;
     const would_date = payload.would_date ? 1 : 0;

     try {
          // Create the feedback entry
          const feedback = await PhotoFeedback.create({
               viewer_id: viewerId,
               candidate_id: candidateId,
               photo_id: payload.photo_id,
               attractiveness,
               would_date,
               timestamp: new Date(),
          });

          // Update taste profile ratings count
          await TasteProfile.findOneAndUpdate(
               { user_id: viewerId },
               {
                    $inc: { total_ratings_given: 1 },
                    $set: { last_updated: new Date() },
               },
               { upsert: true },
          );

          // Update candidate's received ratings count
          await TasteProfile.findOneAndUpdate(
               { user_id: candidateId },
               {
                    $inc: { total_ratings_received: 1 },
                    $set: { last_updated: new Date() },
               },
               { upsert: true },
          );

          return feedback;
     } catch (error: any) {
          if (error.code === 11000) {
               throw new AppError(StatusCodes.CONFLICT, 'You have already rated this photo');
          }
          throw error;
     }
};

// Submit batch photo ratings
const submitBatchPhotoRatings = async (user: JwtPayload, payload: IBatchPhotoFeedback) => {
     const viewerId = new Types.ObjectId(user.id);
     const results = [];
     const errors = [];

     for (const feedback of payload.feedbacks) {
          try {
               const result = await submitPhotoRating(user, feedback);
               results.push(result);
          } catch (error: any) {
               errors.push({
                    candidate_id: feedback.candidate_id,
                    photo_id: feedback.photo_id,
                    error: error.message,
               });
          }
     }

     return {
          successful_ratings: results.length,
          failed_ratings: errors.length,
          results,
          errors,
     };
};

// Get photos for user to rate (excluding already rated ones)
const getPhotosToRate = async (user: JwtPayload, limit: number = 20) => {
     const viewerId = new Types.ObjectId(user.id);

     // Get users that the current user hasn't rated yet
     const alreadyRatedUsers = await PhotoFeedback.distinct('candidate_id', {
          viewer_id: viewerId,
     });

     // Add the current user to exclusion list
     alreadyRatedUsers.push(viewerId);

     // Find users with photos that haven't been rated by this viewer
     const candidatesWithPhotos = await User.aggregate([
          {
               $match: {
                    _id: { $nin: alreadyRatedUsers },
                    $or: [{ images: { $exists: true, $ne: [], $not: { $size: 0 } } }, { image: { $exists: true, $ne: [], $not: { $size: 0 } } }],
                    isDeleted: false,
                    status: 'active',
               },
          },
          {
               $addFields: {
                    allImages: {
                         $concatArrays: [{ $ifNull: ['$images', []] }, { $ifNull: ['$image', []] }],
                    },
               },
          },
          {
               $match: {
                    allImages: { $ne: [] },
               },
          },
          {
               $sample: { size: limit },
          },
          {
               $project: {
                    _id: 1,
                    firstName: 1,
                    lastName: 1,
                    age: 1,
                    allImages: 1,
               },
          },
     ]);

     // Format the response to include individual photos
     const photosToRate = [];

     for (const candidate of candidatesWithPhotos) {
          for (const [index, imageUrl] of candidate.allImages.entries()) {
               if (photosToRate.length >= limit) break;

               photosToRate.push({
                    candidate_id: candidate._id,
                    candidate_name: `${candidate.firstName} ${candidate.lastName}`,
                    candidate_age: candidate.age,
                    photo_id: `${candidate._id}_${index}`,
                    photo_url: imageUrl,
               });
          }
          if (photosToRate.length >= limit) break;
     }

     return photosToRate;
};

// Get user's rating history
const getUserRatingHistory = async (user: JwtPayload, page: number = 1, limit: number = 20) => {
     const viewerId = new Types.ObjectId(user.id);
     const skip = (page - 1) * limit;

     const ratings = await PhotoFeedback.find({ viewer_id: viewerId }).populate('candidate_id', 'firstName lastName images').sort({ timestamp: -1 }).skip(skip).limit(limit);

     const total = await PhotoFeedback.countDocuments({ viewer_id: viewerId });

     return {
          ratings,
          pagination: {
               current_page: page,
               total_pages: Math.ceil(total / limit),
               total_ratings: total,
               has_next: page < Math.ceil(total / limit),
               has_prev: page > 1,
          },
     };
};

// Get ratings received by a user
const getUserReceivedRatings = async (user: JwtPayload, page: number = 1, limit: number = 20) => {
     const userId = new Types.ObjectId(user.id);
     const skip = (page - 1) * limit;

     const ratings = await PhotoFeedback.find({ candidate_id: userId }).populate('viewer_id', 'firstName lastName').sort({ timestamp: -1 }).skip(skip).limit(limit);

     const total = await PhotoFeedback.countDocuments({ candidate_id: userId });

     // Get aggregated stats
     const stats = await PhotoFeedback.getAggregatedFeedback(user.id);

     return {
          ratings,
          stats,
          pagination: {
               current_page: page,
               total_pages: Math.ceil(total / limit),
               total_ratings: total,
               has_next: page < Math.ceil(total / limit),
               has_prev: page > 1,
          },
     };
};

// Get user's rating statistics
const getUserRatingStats = async (user: JwtPayload) => {
     const userId = new Types.ObjectId(user.id);

     const [givenStats, receivedStats, tasteProfile] = await Promise.all([
          PhotoFeedback.aggregate([
               { $match: { viewer_id: userId } },
               {
                    $group: {
                         _id: null,
                         total_ratings: { $sum: 1 },
                         attractiveness_yes: { $sum: '$attractiveness' },
                         would_date_yes: { $sum: '$would_date' },
                         avg_attractiveness: { $avg: '$attractiveness' },
                         avg_would_date: { $avg: '$would_date' },
                    },
               },
          ]),
          PhotoFeedback.aggregate([
               { $match: { candidate_id: userId } },
               {
                    $group: {
                         _id: null,
                         total_ratings: { $sum: 1 },
                         attractiveness_yes: { $sum: '$attractiveness' },
                         would_date_yes: { $sum: '$would_date' },
                         avg_attractiveness: { $avg: '$attractiveness' },
                         avg_would_date: { $avg: '$would_date' },
                    },
               },
          ]),
          TasteProfile.findByUserId(user.id),
     ]);

     return {
          ratings_given: givenStats[0] || {
               total_ratings: 0,
               attractiveness_yes: 0,
               would_date_yes: 0,
               avg_attractiveness: 0,
               avg_would_date: 0,
          },
          ratings_received: receivedStats[0] || {
               total_ratings: 0,
               attractiveness_yes: 0,
               would_date_yes: 0,
               avg_attractiveness: 0,
               avg_would_date: 0,
          },
          taste_profile: {
               cold_start_completed: tasteProfile?.cold_start_completed || false,
               confidence_score: tasteProfile?.confidence_score || 0,
               last_updated: tasteProfile?.last_updated,
          },
     };
};

export const PhotoRankingService = {
     submitPhotoRating,
     submitBatchPhotoRatings,
     getPhotosToRate,
     getUserRatingHistory,
     getUserReceivedRatings,
     getUserRatingStats,
};
