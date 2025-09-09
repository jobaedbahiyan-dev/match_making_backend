import bcrypt from 'bcrypt';
import { StatusCodes } from 'http-status-codes';
import { model, Schema } from 'mongoose';
import config from '../../../config';
import { USER_ROLES } from '../../../enums/user';
import AppError from '../../../errors/AppError';
import { IUser, UserModel, BodyStats, EduJob, Lifestyle, Habits, Interests } from './user.interface';

// Nested schemas for complex fields
const BodyStatsSchema = new Schema<BodyStats>({
     heightCm: { type: Number, min: 30, max: 300 },
     weightKg: { type: Number, min: 10, max: 400 },
}, { _id: false });

const EduJobSchema = new Schema<EduJob>({
     educationLevel: { 
          type: String, 
          enum: ["High School", "Diploma", "Bachelors", "Masters", "PhD", "Other"],
          required: false 
     },
     jobTitle: { type: String, required: false },
     annualIncome: { type: Number, min: 0, required: false },
}, { _id: false });

const LifestyleSchema = new Schema<Lifestyle>({
     sleepingStyle: { type: String, required: false },
     loveStyle: { type: String, required: false },
     weekends: { type: String, required: false },
     traveling: { type: String, required: false },
     homeEnvironment: { type: String, required: false },
     livingSpace: { type: String, required: false },
}, { _id: false });

const HabitsSchema = new Schema<Habits>({
     communicationStyle: { type: [String], required: false },
     workout: { type: String, required: false },
     eatingStyle: { type: [String], required: false },
     socialMedia: { type: String, required: false },
     smokeOrDrink: { type: String, required: false },
     newExercise: { type: String, required: false },
}, { _id: false });

const InterestsSchema = new Schema<Interests>({
    hobbies: { type: [String], required: false },
    creativeOutlets: { type: [String], required: false },
    fitnessAndSports: { type: [String], required: false },
    entertainment: { type: [String], required: false },
    leisureActivities: { type: [String], required: false },
    musicGenres: { type: [String], required: false },
    healthAndWellness: { type: [String], required: false },
    readingAndContent: { type: [String], required: false },
}, { _id: false });

// Removed LocationSchema - using Mixed type instead

const userSchema = new Schema<IUser, UserModel>(
     {
          firstName: {
               type: String,
               required: false
          },
          lastName: {
               type: String,
               required: false
          },
          role: {
               type: String,
               enum: Object.values(USER_ROLES),
               default: USER_ROLES.USER,
          },
          email: {
               type: String,
               required: true,
               lowercase: true,
          },
          password: {
          type: String,
          required: false,
          select: false,
          minlength: 8,
     },
     googleId: {
          type: String,
          sparse: true,
     },
     facebookId: {
          type: String,
          sparse: true,
     },
     oauthProvider: {
          type: String,
          enum: ['google', 'facebook'],
     },
          phone: {
               type: String,
               required: false,
               sparse: true,
          },
          age: {
               type: Number,
               default: 0,
          },
          gender: {
               type: String,
               enum: ['male', 'female', 'non-binary', 'trans', 'other'],
               default: '',
          },
          location: {
               type: Schema.Types.Mixed,
               required: false,
               default: undefined,
               validate: {
                    validator: function(location: any) {
                         if (!location) return true; // Allow null/undefined
                         if (typeof location !== 'object') return false;
                         if (location.type !== 'Point') return false;
                         if (!Array.isArray(location.coordinates)) return false;
                         if (location.coordinates.length !== 2) return false;
                         const [lng, lat] = location.coordinates;
                         return typeof lng === 'number' && typeof lat === 'number' &&
                                !isNaN(lng) && !isNaN(lat) &&
                                lng >= -180 && lng <= 180 &&
                                lat >= -90 && lat <= 90;
                    },
                    message: 'Location must be a valid GeoJSON Point with coordinates [longitude, latitude]'
               }
          },

          bodyImage: {
               type: String,
               default: '',
          },
          headShotImage: {
               type: String,
               default: '',
          },
          personalityImage: {
               type: String,
               default: '',
          },
          image: {
               type: [String],
               default: [],
          },
          likeToMeet: {
               type: [String],
               default: [],
          },
          relationType: {
               type: String,
               required: false,
          },
          body: {
               type: BodyStatsSchema,
               required: false,
          },
          eduJob: {
               type: EduJobSchema,
               required: false,
          },
          interests: {
               type: InterestsSchema,
               required: false,
          },
          personalTraitsInspire: {
               type: [String],
               default: [],
          },
          religion: {
               type: String,
               required: false,
          },
          zodiacSign: {
               type: String,
               enum: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"],
               required: false,
          },
          lifestyle: {
               type: LifestyleSchema,
               required: false,
          },
          habits: {
               type: HabitsSchema,
               required: false,
          },
          beliefsOtherText: {
               type: String,
               required: false,
          },
          address: {
               type: String,
               required: false,
          },
          traitsOtherText: {
               type: String,
               required: false,
          },
          aboutMe: {
               type: String,
               required: false,
          },
          status: {
               type: String,
               enum: ['active', 'blocked'],
               default: 'active',
          },
          isVerified: {
               type: Boolean,
               default: false,
          },
          profileCompletionPercentage: {
               type: Number,
               default: 0,
               min: 0,
               max: 100,
          },
          isDeleted: {
               type: Boolean,
               default: false,
          },

          authentication: {
               type: {
                    isResetPassword: {
                         type: Boolean,
                         default: false,
                    },
                    oneTimeCode: {
                         type: Number,
                         default: null,
                    },
                    expireAt: {
                         type: Date,
                         default: null,
                    },
               },
               select: false,
          },
     },
     { timestamps: true },
);

// Exist User Check
userSchema.statics.isExistUserById = async (id: string) => {
     return await User.findById(id);
};

userSchema.statics.isExistUserByEmail = async (email: string) => {
     return await User.findOne({ email });
};
userSchema.statics.isExistUserByPhone = async (contact: string) => {
     return await User.findOne({ phone: contact });
};

// Password Matching
userSchema.statics.isMatchPassword = async (password: string, hashPassword: string): Promise<boolean> => {
     return await bcrypt.compare(password, hashPassword);
};

// Pre-Save Hook for Password Hashing and Email Uniqueness
userSchema.pre('save', async function (next) {
     const user = this as IUser;

     // Handle incomplete location data
     if (user.location !== undefined && user.location !== null) {
          if (typeof user.location === 'object') {
               // Check if location has invalid or missing coordinates
               if (!user.location.coordinates || 
                   !Array.isArray(user.location.coordinates) || 
                   user.location.coordinates.length !== 2 ||
                   user.location.type !== 'Point') {
                    // Remove invalid location
                    user.location = undefined;
               }
          }
     }

     // Hash password if it's modified and user is super admin
     if ((this as any).isModified('password') && user.password && user.role === USER_ROLES.SUPER_ADMIN) {
          user.password = await bcrypt.hash(user.password, Number(config.bcrypt_salt_rounds));
     }

     // Auto-verify OAuth users
     if (user.oauthProvider && (user.googleId || user.facebookId)) {
          user.isVerified = true;
     }

     // Check for duplicate email
     if ((this as any).isModified('email')) {
          const existingUser = await User.findOne({ email: user.email });
          if (existingUser && existingUser._id.toString() !== (user as any)._id?.toString()) {
               throw new AppError(StatusCodes.BAD_REQUEST, 'Email already exists!');
          }
     }

     next();
});

// Query Middleware
userSchema.pre('find', function (next) {
     this.find({ isDeleted: { $ne: true } });
     next();
});

userSchema.pre('findOne', function (next) {
     this.find({ isDeleted: { $ne: true } });
     next();
});

userSchema.pre('aggregate', function (next) {
     this.pipeline().unshift({ $match: { isDeleted: { $ne: true } } });
     next();
});

// Create indexes for better performance
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ phone: 1 }, { unique: true, sparse: true });
userSchema.index({ googleId: 1 }, { unique: true, sparse: true });
userSchema.index({ facebookId: 1 }, { unique: true, sparse: true });
userSchema.index({ isDeleted: 1 });
userSchema.index({ role: 1 });
userSchema.index({ isVerified: 1 });

// Geospatial index for location-based queries (commented out to prevent auto-creation of location defaults)
// userSchema.index({ location: '2dsphere' });

// Compound indexes for matching queries
userSchema.index({ gender: 1, age: 1, isDeleted: 1 });
// userSchema.index({ location: '2dsphere', gender: 1, age: 1 }); // Commented out to prevent auto-creation of location defaults

export const User = model<IUser, UserModel>('User', userSchema);
