import { Types } from 'mongoose';
import { User } from '../user/user.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import AppError from '../../../errors/AppError';
import { StatusCodes } from 'http-status-codes';

interface IOnboardingData {
     basic_info?: {
          age?: number;
          gender?: string;
          interested_in?: string;
          bio?: string;
     };
     location?: {
          type?: 'coordinates' | 'zipcode';
          coordinates?: {
               latitude: number;
               longitude: number;
          };
          zipcode?: string;
          city?: string;
          state?: string;
          country?: string;
     };
     preferences?: {
          age_range?: {
               min: number;
               max: number;
          };
          distance_range?: number;
          interested_in?: string[];
     };
     lifestyle?: {
          drinking?: string;
          smoking?: string;
          exercise?: string;
          diet?: string;
     };
     education_work?: {
          education_level?: string;
          occupation?: string;
          company?: string;
     };
     interests?: string[];
     zodiac_sign?: string;
}

interface IOnboardingStatus {
     is_completed: boolean;
     completed_steps: string[];
     remaining_steps: string[];
     verification_status: {
          email_verified: boolean;
          phone_verified: boolean;
     };
     photos_uploaded: boolean;
     photos_count: number;
     location_set: boolean;
     cold_start_ready: boolean;
     can_start_rating: boolean;
}

interface IOnboardingQuestion {
     id: string;
     question: string;
     type: 'single_choice' | 'multiple_choice' | 'text' | 'number' | 'range';
     options?: string[];
     required: boolean;
     category: string;
     order: number;
}

class OnboardingServiceClass {
     private readonly REQUIRED_STEPS = ['account_verification', 'basic_info', 'photos_upload', 'location_setup'];

     private readonly OPTIONAL_STEPS = ['preferences', 'lifestyle', 'education_work', 'interests', 'zodiac_sign'];

     private readonly MIN_PHOTOS_REQUIRED = 3;
     private readonly MAX_PHOTOS_ALLOWED = 6;

     /**
      * Complete user onboarding process
      */
     async completeOnboarding(user: any) {
          try {
               const userId = user._id;
               const updateData: any = {};
               // Mark onboarding as completed
               updateData.onboarding_completed = true;
               updateData.onboarding_completed_at = new Date();

               const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true });

               if (!updatedUser) {
                    throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
               }

               // Initialize taste profile if not exists
               await this.initializeTasteProfile(userId);

               return {
                    user: updatedUser,
                    onboarding_status: await this.getOnboardingStatus(updatedUser),
               };
          } catch (error) {
               console.error('Error completing onboarding:', error);
               throw error;
          }
     }

     /**
      * Get onboarding status
      */
     async getOnboardingStatus(user: any): Promise<IOnboardingStatus> {
          const completedSteps: string[] = [];
          const remainingSteps: string[] = [];

          // Check account verification
          if (user.isEmailVerified && user.isPhoneVerified) {
               completedSteps.push('account_verification');
          } else {
               remainingSteps.push('account_verification');
          }

          // Check basic info
          if (user.age && user.gender && user.interested_in) {
               completedSteps.push('basic_info');
          } else {
               remainingSteps.push('basic_info');
          }

          // Check photos
          const photosCount = user.photos?.length || 0;
          if (photosCount >= this.MIN_PHOTOS_REQUIRED) {
               completedSteps.push('photos_upload');
          } else {
               remainingSteps.push('photos_upload');
          }

          // Check location
          if (user.location || user.zipcode) {
               completedSteps.push('location_setup');
          } else {
               remainingSteps.push('location_setup');
          }

          // Check optional steps
          if (user.preferences) completedSteps.push('preferences');
          if (user.lifestyle) completedSteps.push('lifestyle');
          if (user.eduJob) completedSteps.push('education_work');
          if (user.interests?.length > 0) completedSteps.push('interests');
          if (user.zodiacSign) completedSteps.push('zodiac_sign');

          const requiredCompleted = this.REQUIRED_STEPS.every((step) => completedSteps.includes(step));
          const canStartRating = requiredCompleted && photosCount >= this.MIN_PHOTOS_REQUIRED;

          return {
               is_completed: requiredCompleted,
               completed_steps: completedSteps,
               remaining_steps: remainingSteps,
               verification_status: {
                    email_verified: user.isEmailVerified || false,
                    phone_verified: user.isPhoneVerified || false,
               },
               photos_uploaded: photosCount > 0,
               photos_count: photosCount,
               location_set: !!user.location,
               cold_start_ready: canStartRating,
               can_start_rating: canStartRating,
          };
     }

     /**
      * Get cold start status
      */
     async getColdStartStatus(user: any): Promise<any> {
          const userId = user._id;

          // Check if user has completed onboarding
          const onboardingStatus = await this.getOnboardingStatus(user);

          if (!onboardingStatus.can_start_rating) {
               return {
                    cold_start_ready: false,
                    reason: 'Onboarding not completed',
                    onboarding_status: onboardingStatus,
               };
          }

          // Check rating count
          const ratingsGiven = await PhotoFeedback.countDocuments({ viewer_id: new Types.ObjectId(userId) });
          const coldStartCompleted = ratingsGiven >= 20;

          // Check if taste profile exists
          const tasteProfile = await TasteProfile.findOne({ user_id: new Types.ObjectId(userId) });

          return {
               cold_start_ready: true,
               cold_start_completed: coldStartCompleted,
               ratings_given: ratingsGiven,
               ratings_needed: Math.max(0, 20 - ratingsGiven),
               taste_profile_exists: !!tasteProfile,
               confidence_score: tasteProfile?.confidence_score || 0,
          };
     }

     /**
      * Initialize photo ranking system
      */
     async initializePhotoRanking(user: any): Promise<any> {
          const userId = user._id;

          // Check if user can start rating
          const coldStartStatus = await this.getColdStartStatus(user);

          if (!coldStartStatus.cold_start_ready) {
               throw new AppError(StatusCodes.BAD_REQUEST, 'User not ready for photo ranking');
          }

          // Initialize taste profile if not exists
          await this.initializeTasteProfile(userId);

          return {
               initialized: true,
               cold_start_status: coldStartStatus,
               next_step: 'start_photo_ratings',
          };
     }

     /**
      * Initialize taste profile for user
      */
     private async initializeTasteProfile(userId: string): Promise<void> {
          const existingProfile = await TasteProfile.findOne({ user_id: new Types.ObjectId(userId) });

          if (!existingProfile) {
               await TasteProfile.create({
                    user_id: new Types.ObjectId(userId),
                    taste_vector: new Array(50).fill(0), // Initialize with zeros
                    appeal_vector: new Array(50).fill(0),
                    total_ratings_given: 0,
                    total_ratings_received: 0,
                    confidence_score: 0,
                    cold_start_completed: false,
                    last_updated: new Date(),
                    version: Date.now(),
               });
          }
     }
}

export const OnboardingService = new OnboardingServiceClass();
