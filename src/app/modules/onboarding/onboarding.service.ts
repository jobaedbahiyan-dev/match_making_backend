import { Types } from 'mongoose';
import { User } from '../user/user.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import AppError from '../../../errors/AppError';
import { StatusCodes } from 'http-status-codes';
// import { uploadToCloudinary } from '../../../helpers/cloudinaryHelper';
import { emailHelper } from '../../../helpers/emailHelper';
import generateOTP from '../../../utils/generateOTP';
import config from '../../../config';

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
  private readonly REQUIRED_STEPS = [
    'account_verification',
    'basic_info',
    'photos_upload',
    'location_setup'
  ];

  private readonly OPTIONAL_STEPS = [
    'preferences',
    'lifestyle',
    'education_work',
    'interests',
    'zodiac_sign'
  ];

  private readonly MIN_PHOTOS_REQUIRED = 3;
  private readonly MAX_PHOTOS_ALLOWED = 6;

  /**
   * Complete user onboarding process
   */
  async completeOnboarding(user: any, onboardingData: IOnboardingData): Promise<any> {
    try {
      const userId = user._id;
      const updateData: any = {};

      // Update basic info
      if (onboardingData.basic_info) {
        Object.assign(updateData, onboardingData.basic_info);
      }

      // Update location
      if (onboardingData.location) {
        if (onboardingData.location.type === 'coordinates' && onboardingData.location.coordinates) {
          updateData.location = {
            type: 'Point',
            coordinates: [onboardingData.location.coordinates.longitude, onboardingData.location.coordinates.latitude]
          };
        } else if (onboardingData.location.zipcode) {
          updateData.zipcode = onboardingData.location.zipcode;
          updateData.city = onboardingData.location.city;
          updateData.state = onboardingData.location.state;
          updateData.country = onboardingData.location.country;
        }
      }

      // Update preferences
      if (onboardingData.preferences) {
        updateData.preferences = onboardingData.preferences;
      }

      // Update lifestyle
      if (onboardingData.lifestyle) {
        updateData.lifestyle = onboardingData.lifestyle;
      }

      // Update education and work
      if (onboardingData.education_work) {
        updateData.eduJob = onboardingData.education_work;
      }

      // Update interests
      if (onboardingData.interests) {
        updateData.interests = onboardingData.interests;
      }

      // Update zodiac sign
      if (onboardingData.zodiac_sign) {
        updateData.zodiacSign = onboardingData.zodiac_sign;
      }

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
        onboarding_status: await this.getOnboardingStatus(updatedUser)
      };
    } catch (error) {
      console.error('Error completing onboarding:', error);
      throw error;
    }
  }

  /**
   * Update onboarding answers
   */
  async updateOnboardingAnswers(user: any, answers: Record<string, any>): Promise<any> {
    const userId = user._id;
    const updateData: any = {};

    // Map answers to user fields
    Object.keys(answers).forEach(key => {
      switch (key) {
        case 'age':
        case 'gender':
        case 'interested_in':
        case 'bio':
          updateData[key] = answers[key];
          break;
        case 'drinking':
        case 'smoking':
        case 'exercise':
        case 'diet':
          if (!updateData.lifestyle) updateData.lifestyle = {};
          updateData.lifestyle[key] = answers[key];
          break;
        case 'education_level':
        case 'occupation':
        case 'company':
          if (!updateData.eduJob) updateData.eduJob = {};
          updateData.eduJob[key] = answers[key];
          break;
        case 'interests':
        case 'zodiacSign':
          updateData[key] = answers[key];
          break;
        default:
          updateData[key] = answers[key];
      }
    });

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true });

    if (!updatedUser) {
      throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
    }

    return {
      user: updatedUser,
      updated_fields: Object.keys(answers)
    };
  }

  /**
   * Upload profile photos
   */
  async uploadProfilePhotos(user: any, files: Express.Multer.File[]): Promise<any> {
    const userId = user._id;
    const currentUser = await User.findById(userId);

    if (!currentUser) {
      throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
    }

    const currentPhotosCount = (currentUser as any).photos?.length || 0;
    const newPhotosCount = files.length;
    const totalPhotosCount = currentPhotosCount + newPhotosCount;

    if (totalPhotosCount > this.MAX_PHOTOS_ALLOWED) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        `Maximum ${this.MAX_PHOTOS_ALLOWED} photos allowed. You currently have ${currentPhotosCount} photos.`
      );
    }

    // Upload photos to cloudinary (temporarily disabled)
    // const uploadPromises = files.map(file => 
    //   uploadToCloudinary(file, `users/${userId}/photos`)
    // );
    // const uploadResults = await Promise.all(uploadPromises);
    const photoUrls = files.map((file: any) => `https://example.com/photos/${file.filename}`);

    // Update user photos
    const existingPhotos = (currentUser as any).photos || [];
    const updatedPhotos = [...existingPhotos, ...photoUrls];

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { photos: updatedPhotos },
      { new: true }
    );

    return {
      user: updatedUser,
      uploaded_photos: photoUrls,
      total_photos: updatedPhotos.length,
      photos_requirement_met: updatedPhotos.length >= this.MIN_PHOTOS_REQUIRED
    };
  }

  /**
   * Update user location
   */
  async updateLocation(user: any, locationData: any): Promise<any> {
    const userId = user._id;
    const updateData: any = {};

    if (locationData.type === 'coordinates' && locationData.coordinates) {
      updateData.location = {
        type: 'Point',
        coordinates: [locationData.coordinates.longitude, locationData.coordinates.latitude]
      };
    } else if (locationData.zipcode) {
      updateData.zipcode = locationData.zipcode;
      updateData.city = locationData.city;
      updateData.state = locationData.state;
      updateData.country = locationData.country;
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true });

    if (!updatedUser) {
      throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
    }

    return {
      user: updatedUser,
      location_set: true
    };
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

    const requiredCompleted = this.REQUIRED_STEPS.every(step => completedSteps.includes(step));
    const canStartRating = requiredCompleted && photosCount >= this.MIN_PHOTOS_REQUIRED;

    return {
      is_completed: requiredCompleted,
      completed_steps: completedSteps,
      remaining_steps: remainingSteps,
      verification_status: {
        email_verified: user.isEmailVerified || false,
        phone_verified: user.isPhoneVerified || false
      },
      photos_uploaded: photosCount > 0,
      photos_count: photosCount,
      location_set: !!(user.location || user.zipcode),
      cold_start_ready: canStartRating,
      can_start_rating: canStartRating
    };
  }

  /**
   * Get onboarding questions
   */
  async getOnboardingQuestions(): Promise<IOnboardingQuestion[]> {
    return [
      {
        id: 'age',
        question: 'What is your age?',
        type: 'number',
        required: true,
        category: 'basic_info',
        order: 1
      },
      {
        id: 'gender',
        question: 'What is your gender?',
        type: 'single_choice',
        options: ['Male', 'Female', 'Non-binary', 'Other'],
        required: true,
        category: 'basic_info',
        order: 2
      },
      {
        id: 'interested_in',
        question: 'Who are you interested in?',
        type: 'single_choice',
        options: ['Men', 'Women', 'Everyone'],
        required: true,
        category: 'basic_info',
        order: 3
      },
      {
        id: 'bio',
        question: 'Tell us about yourself',
        type: 'text',
        required: false,
        category: 'basic_info',
        order: 4
      },
      {
        id: 'drinking',
        question: 'Do you drink alcohol?',
        type: 'single_choice',
        options: ['Never', 'Rarely', 'Socially', 'Regularly'],
        required: false,
        category: 'lifestyle',
        order: 5
      },
      {
        id: 'smoking',
        question: 'Do you smoke?',
        type: 'single_choice',
        options: ['Never', 'Rarely', 'Socially', 'Regularly'],
        required: false,
        category: 'lifestyle',
        order: 6
      },
      {
        id: 'exercise',
        question: 'How often do you exercise?',
        type: 'single_choice',
        options: ['Never', 'Rarely', 'Sometimes', 'Often', 'Daily'],
        required: false,
        category: 'lifestyle',
        order: 7
      },
      {
        id: 'education_level',
        question: 'What is your education level?',
        type: 'single_choice',
        options: ['High School', 'Some College', 'Bachelor\'s Degree', 'Master\'s Degree', 'PhD', 'Other'],
        required: false,
        category: 'education_work',
        order: 8
      },
      {
        id: 'occupation',
        question: 'What is your occupation?',
        type: 'text',
        required: false,
        category: 'education_work',
        order: 9
      },
      {
        id: 'interests',
        question: 'What are your interests?',
        type: 'multiple_choice',
        options: [
          'Travel', 'Music', 'Movies', 'Sports', 'Reading', 'Cooking',
          'Art', 'Photography', 'Gaming', 'Fitness', 'Dancing', 'Technology',
          'Nature', 'Fashion', 'Food', 'Animals', 'Politics', 'Science'
        ],
        required: false,
        category: 'interests',
        order: 10
      },
      {
        id: 'zodiacSign',
        question: 'What is your zodiac sign?',
        type: 'single_choice',
        options: [
          'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
          'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
        ],
        required: false,
        category: 'zodiac_sign',
        order: 11
      }
    ];
  }

  /**
   * Verify user account
   */
  async verifyAccount(user: any, verificationCode: string, verificationType: 'email' | 'phone'): Promise<any> {
    const userId = user._id;
    
    // In a real implementation, you would check the verification code against stored codes
    // For now, we'll simulate successful verification
    
    const updateData: any = {};
    
    if (verificationType === 'email') {
      updateData.isEmailVerified = true;
      updateData.emailVerifiedAt = new Date();
    } else if (verificationType === 'phone') {
      updateData.isPhoneVerified = true;
      updateData.phoneVerifiedAt = new Date();
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true });

    if (!updatedUser) {
      throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
    }

    return {
      user: updatedUser,
      verification_type: verificationType,
      verified: true
    };
  }

  /**
   * Resend verification code
   */
  async resendVerificationCode(user: any, verificationType: 'email' | 'phone'): Promise<any> {
    const otp = generateOTP();
    
    if (verificationType === 'email') {
      // Send email verification
      await emailHelper.sendEmail({
        to: user.email,
        subject: 'Verify Your Email - Dating App',
        html: `<p>Your verification code is: <strong>${otp}</strong></p>`
      });
    } else if (verificationType === 'phone') {
      // In a real implementation, you would send SMS
      console.log(`SMS verification code for ${user.phone}: ${otp}`);
    }

    // Store the OTP in database (in a real implementation)
    // For now, we'll just return success

    return {
      verification_type: verificationType,
      code_sent: true,
      expires_in: 300 // 5 minutes
    };
  }

  /**
   * Skip onboarding step
   */
  async skipOnboardingStep(user: any, stepName: string): Promise<any> {
    if (this.REQUIRED_STEPS.includes(stepName)) {
      throw new AppError(StatusCodes.BAD_REQUEST, 'Cannot skip required onboarding step');
    }

    const userId = user._id;
    const updateData = {
      [`skipped_steps.${stepName}`]: true
    };

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true });

    return {
      user: updatedUser,
      skipped_step: stepName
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
        onboarding_status: onboardingStatus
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
      confidence_score: tasteProfile?.confidence_score || 0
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
      next_step: 'start_photo_ratings'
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
        version: Date.now()
      });
    }
  }
}

export const OnboardingService = new OnboardingServiceClass();