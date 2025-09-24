import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import { USER_ROLES } from '../../../enums/user';
import { emailHelper } from '../../../helpers/emailHelper';
import { emailTemplate } from '../../../shared/emailTemplate';
import unlinkFile from '../../../shared/unlinkFile';
import { IUser } from './user.interface';
import { User } from './user.model';
import AppError from '../../../errors/AppError';
import generateOTP from '../../../utils/generateOTP';
// create user
const createUserToDB = async (payload: IUser): Promise<IUser> => {
     //set role
     const user = await User.isExistUserByEmail(payload.email);
     if (user) {
          throw new AppError(StatusCodes.CONFLICT, 'Email already exists');
     }
     const createUser = await User.create(payload);
     if (!createUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Failed to create user');
     }
     //send email
     const otp = generateOTP(4);
     const values = {
          name: createUser.firstName + ' ' + createUser.lastName,
          otp: otp,
          email: createUser.email!,
     };
     const createAccountTemplate = emailTemplate.createAccount(values);
     emailHelper.sendEmail(createAccountTemplate);

     //save to DB
     const authentication = {
          oneTimeCode: otp,
          expireAt: new Date(Date.now() + 3 * 60000),
     };
     await User.findOneAndUpdate({ _id: createUser._id }, { $set: { authentication } });

     return createUser;
};





// get user profile
const getUserProfileFromDB = async (user: JwtPayload): Promise<Partial<IUser>> => {
     const { id } = user;
     const isExistUser = await User.isExistUserById(id);
     if (!isExistUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
     }

     // Calculate and update profile completion percentage
     const completionPercentage = calculateProfileCompletionPercentage(isExistUser);
     await User.findByIdAndUpdate(id, { profileCompletionPercentage: completionPercentage });

     // Return user with updated completion percentage
     const updatedUser = await User.findById(id);
     return updatedUser || isExistUser;
};


const updateProfileToDB = async (user: JwtPayload, payload: Partial<IUser>): Promise<Partial<IUser | null>> => {
     const { id } = user;
     const isExistUser = await User.isExistUserById(id);
     if (!isExistUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
     }

     // Handle image unlinking only if new images are provided
     if (payload.image && payload.image !== null && isExistUser.image) {
          unlinkFile(isExistUser.image);
     }

     // Clean payload - remove null and undefined values, but keep empty strings and 0 values
     const cleanPayload = JSON.parse(JSON.stringify(payload, (key, value) => {
          // Only remove null values, keep undefined, empty strings, 0, false, etc.
          return value === null ? undefined : value;
     }));

     // Remove undefined values completely
     const removeUndefined = (obj: any): any => {
          if (Array.isArray(obj)) {
               return obj.map(removeUndefined);
          } else if (obj !== null && typeof obj === 'object') {
               const cleaned: any = {};
               Object.keys(obj).forEach(key => {
                    const value = obj[key];
                    if (value !== undefined) {
                         cleaned[key] = removeUndefined(value);
                    }
               });
               return cleaned;
          }
          return obj;
     };

     const finalPayload = removeUndefined(cleanPayload);

     // Helper function to create dot notation for MongoDB
     const createDotNotation = (obj: any, prefix = ''): any => {
          const dotNotation: any = {};

          Object.keys(obj).forEach(key => {
               const value = obj[key];
               const newKey = prefix ? `${prefix}.${key}` : key;

               if (value !== undefined) {
                    if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
                         // It's a nested object (but not Date, Array, or null) - create dot notation
                         const nestedDotNotation = createDotNotation(value, newKey);
                         Object.assign(dotNotation, nestedDotNotation);
                    } else {
                         // It's a direct value, array, Date, or null
                         dotNotation[newKey] = value;
                    }
               }
          });

          return dotNotation;
     };

     // Create update query with dot notation
     const updateQuery = createDotNotation(finalPayload);

     console.log('Original Payload:', payload);
     console.log('Final Payload after cleaning:', finalPayload);
     console.log('Final Update Query with dot notation:', updateQuery);

     // If no fields to update, return existing user
     if (Object.keys(updateQuery).length === 0) {
          console.log('No fields to update, returning existing user');
          return isExistUser;
     }

     try {
          // Perform the update
          const updateDoc = await User.findOneAndUpdate(
               { _id: id },
               { $set: updateQuery },
               {
                    new: true,
                    runValidators: true,
                    // Add this to help with debugging
                    upsert: false
               }
          );

          console.log('Update successful:', !!updateDoc);

          // Update profile completion percentage
          if (updateDoc) {
               await updateProfileCompletionPercentage(id);
          }

          return updateDoc;
     } catch (error) {
          console.error('Update error:', error);
          throw error;
     }
};


// Complete user profile after email verification
const completeProfileToDB = async (userId: string, profileData: any) => {
     const user = await User.findById(userId);

     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found!');
     }
     if (profileData.isVerified) {
          delete profileData.isVerified;
     }
     if (!user.isVerified) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Please verify your email first!');
     }

     // Update user profile
     const updatedUser = await User.findByIdAndUpdate(
          userId,
          { ...profileData },
          { new: true, runValidators: true }
     );
     if (updatedUser) {
          await updateProfileCompletionPercentage(userId);
     }
     return updatedUser;
};

const verifyUserPassword = async (userId: string, password: string) => {
     const user = await User.findById(userId).select('+password');
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found.');
     }
     const isPasswordValid = await User.isMatchPassword(password, user.password || '');
     return isPasswordValid;
};

const deleteUser = async (id: string) => {
     const isExistUser = await User.isExistUserById(id);
     if (!isExistUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
     }

     await User.findByIdAndUpdate(id, {
          $set: { isDeleted: true },
     });

     return true;
};

// ========== USER SEARCH AND MANAGEMENT METHODS ==========

// Find user by ID
const findUserById = async (id: string): Promise<IUser | null> => {
     return await User.findById(id);
};

// Find user by email
const findUserByEmail = async (email: string): Promise<IUser | null> => {
     return await User.findOne({ email });
};

// Find user by Google ID
const findUserByGoogleId = async (googleId: string): Promise<IUser | null> => {
     return await User.findOne({ googleId });
};

// Find user by Facebook ID
const findUserByFacebookId = async (facebookId: string): Promise<IUser | null> => {
     return await User.findOne({ facebookId });
};

// Find all users (with pagination)
const findAllUsers = async (page: number = 1, limit: number = 10) => {
     const skip = (page - 1) * limit;
     const users = await User.find({ isDeleted: { $ne: true } })
          .skip(skip)
          .limit(limit)
          .select('-password');

     const total = await User.countDocuments({ isDeleted: { $ne: true } });

     return {
          users,
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
     };
};

// Find users by role
const findUsersByRole = async (role: USER_ROLES, page: number = 1, limit: number = 10) => {
     const skip = (page - 1) * limit;
     const users = await User.find({ role, isDeleted: { $ne: true } })
          .skip(skip)
          .limit(limit)
          .select('-password');

     const total = await User.countDocuments({ role, isDeleted: { $ne: true } });

     return {
          users,
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
     };
};

// Find OAuth users
const findOAuthUsers = async (provider?: 'google' | 'facebook') => {
     const query = {
          oauthProvider: { $exists: true, $ne: null },
          isDeleted: { $ne: true }
     };

     if (provider) {
          (query as any).oauthProvider = provider;
     }

     return await User.find(query).select('-password');
};

// Find local users (non-OAuth)
const findLocalUsers = async () => {
     return await User.find({
          oauthProvider: { $exists: false },
          isDeleted: { $ne: true }
     }).select('-password');
};


// Get user statistics
const getUserStats = async () => {
     const totalUsers = await User.countDocuments({ isDeleted: { $ne: true } });
     const googleUsers = await User.countDocuments({ googleId: { $exists: true, $ne: null } });
     const facebookUsers = await User.countDocuments({ facebookId: { $exists: true, $ne: null } });
     const localUsers = await User.countDocuments({
          oauthProvider: { $exists: false },
          isDeleted: { $ne: true }
     });
     const verifiedUsers = await User.countDocuments({ verified: true, isDeleted: { $ne: true } });
     const blockedUsers = await User.countDocuments({ status: 'blocked', isDeleted: { $ne: true } });

     return {
          totalUsers,
          googleUsers,
          facebookUsers,
          localUsers,
          verifiedUsers,
          blockedUsers
     };
};

// Link OAuth account to existing user
const linkOAuthAccount = async (userId: string, provider: 'google' | 'facebook', providerId: string) => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const updateData: any = {
          oauthProvider: provider,
          verified: true
     };

     if (provider === 'google') {
          updateData.googleId = providerId;
     } else if (provider === 'facebook') {
          updateData.facebookId = providerId;
     }

     return await User.findByIdAndUpdate(userId, updateData, { new: true });
};

// Update user details
const updateUserDetailsToDB = async (userId: string, payload: Partial<IUser>): Promise<IUser | null> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const updatedUser = await User.findByIdAndUpdate(
          userId,
          { $set: payload },
          { new: true, runValidators: true }
     );

     if (!updatedUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Failed to update user details');
     }

     // Update profile completion percentage
     await updateProfileCompletionPercentage(userId);

     return updatedUser;
};

// Calculate profile completion percentage
const calculateProfileCompletionPercentage = (user: IUser): number => {
     const requiredFields = [
          'firstName',
          'lastName',
          'phone',
          'age',
          'gender',
          'relationType',
          'religion',
          'zodiacSign',
          'bodyImage',
          'headShotImage',
          'personalityImage',
          'image'
     ];

     const optionalFields = [
          'likeToMeet',
          'personalTraitsInspire',
          'body',
          'eduJob',
          'lifestyle',
          'habits',
          'interests',
          'location.coordinates',
          'aboutMe',
          'address',
          'beliefsOtherText',
          'traitsOtherText'
     ];

     let completedFields = 0;
     const totalFields = requiredFields.length + optionalFields.length;

     // Helper function to convert Mongoose document to plain object
     const toPlainObject = (obj: any) => {
          if (obj && typeof obj === 'object' && obj.toObject) {
               return obj.toObject();
          }
          if (obj && typeof obj === 'object' && obj._doc) {
               return obj._doc;
          }
          return obj;
     };

     // Check required fields
     requiredFields.forEach(field => {
          if (field === 'image') {
               const value = user[field as keyof IUser] as string[];
               const hasValidImages = value && Array.isArray(value) && value.length > 0 &&
                    value.some(img => img && typeof img === 'string' && img.trim().replace(/`/g, '') !== '');
               if (hasValidImages) {
                    completedFields++;
               }
          } else {
               const value = user[field as keyof IUser];
               const cleanValue = typeof value === 'string' ? value.trim().replace(/`/g, '') : value;
               if (cleanValue && cleanValue !== '' && cleanValue !== 0) {
                    completedFields++;
               }
          }
     });

     // Check optional fields
     optionalFields.forEach(field => {
          if (field === 'location.coordinates') {
               if (user.location?.coordinates && user.location.coordinates.length === 2) {
                    completedFields++;
               }
          } else if (field === 'likeToMeet' || field === 'personalTraitsInspire') {
               const value = user[field as keyof IUser] as string[];
               const hasValidItems = value && Array.isArray(value) && value.length > 0 &&
                    value.some(item => item && typeof item === 'string' && item.trim().replace(/`/g, '') !== '');
               if (hasValidItems) {
                    completedFields++;
               }
          } else if (field === 'interests') {
               const interests = user.interests;
               if (interests) {
                    // Convert Mongoose document to plain object
                    const plainInterests = toPlainObject(interests);
                    if (plainInterests && typeof plainInterests === 'object') {
                         const hasAnyInterest = Object.values(plainInterests).some(arr =>
                              Array.isArray(arr) && arr.length > 0
                         );
                         if (hasAnyInterest) {
                              completedFields++;
                         }
                    }
               }
          } else if (field === 'body' || field === 'eduJob' || field === 'lifestyle' || field === 'habits') {
               const value = user[field as keyof IUser];
               if (value && typeof value === 'object') {
                    const plainValue = toPlainObject(value);
                    const hasValidData = Object.values(plainValue).some(val => {
                         if (Array.isArray(val)) {
                              return val.length > 0 && val.some(item =>
                                   item && typeof item === 'string' && item.trim() !== ''
                              );
                         }
                         return val !== null && val !== undefined && val !== '';
                    });
                    if (hasValidData) {
                         completedFields++;
                    }
               }
          } else {
               const value = user[field as keyof IUser];
               if (value) {
                    if (typeof value === 'string') {
                         if (value.trim().replace(/`/g, '') !== '') {
                              completedFields++;
                         }
                    } else if (typeof value === 'object' && Object.keys(value).length > 0) {
                         completedFields++;
                    } else if (value !== null && value !== undefined && value !== 0) {
                         completedFields++;
                    }
               }
          }
     });

     return Math.round((completedFields / totalFields) * 100);
};
// Update profile completion percentage
const updateProfileCompletionPercentage = async (userId: string): Promise<void> => {
     const user = await User.findById(userId);
     if (user) {
          const completionPercentage = calculateProfileCompletionPercentage(user);
          await User.findByIdAndUpdate(userId, { profileCompletionPercentage: completionPercentage });
     }
};

// Update user location coordinates
const updateUserLocationToDB = async (userId: string, coordinates: number[]): Promise<IUser | null> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const updatedUser = await User.findByIdAndUpdate(
          userId,
          {
               $set: {
                    'location.coordinates': coordinates,
                    'location.type': 'Point'
               }
          },
          { new: true, runValidators: true }
     );

     if (!updatedUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, 'Failed to update user location');
     }

     // Update profile completion percentage
     await updateProfileCompletionPercentage(userId);

     return updatedUser;
};

// Unlink OAuth account
const unlinkOAuthAccount = async (userId: string, provider: 'google' | 'facebook') => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const updateData: any = {};

     if (provider === 'google') {
          updateData.googleId = null;
          updateData.oauthProvider = user.facebookId ? 'facebook' : null;
     } else if (provider === 'facebook') {
          updateData.facebookId = null;
          updateData.oauthProvider = user.googleId ? 'google' : null;
     }

     return await User.findByIdAndUpdate(userId, updateData, { new: true });
};
const getOtherUserProfileFromDB = async (id: string) => {
     const isExistUser = await User.isExistUserById(id);
     if (!isExistUser) {
          throw new AppError(StatusCodes.BAD_REQUEST, "User doesn't exist!");
     }
     return isExistUser;
};


export const UserService = {
     createUserToDB,
     getUserProfileFromDB,
     updateProfileToDB,
     completeProfileToDB,
     deleteUser,
     verifyUserPassword,
     getOtherUserProfileFromDB,
     // New search and management methods
     findUserById,
     findUserByEmail,
     findUserByGoogleId,
     findUserByFacebookId,
     findAllUsers,
     findUsersByRole,
     findOAuthUsers,
     findLocalUsers,
     getUserStats,
     linkOAuthAccount,
     unlinkOAuthAccount,
     // Update methods
     updateUserDetailsToDB,
     updateUserLocationToDB,
     // Profile completion methods
     calculateProfileCompletionPercentage,
     updateProfileCompletionPercentage,
};
