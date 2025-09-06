import bcrypt from 'bcrypt';
import { StatusCodes } from 'http-status-codes';
import { model, Schema } from 'mongoose';
import config from '../../../config';
import { USER_ROLES } from '../../../enums/user';
import AppError from '../../../errors/AppError';
import { IUser, UserModel, BodyStats, EduJob, Lifestyle, Habits, ZodiacSign } from './user.interface';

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
               unique: true,
               lowercase: true,
          },
          phone: {
               type: String,
               default: '',
          },
          age: {
               type: Number,
               default: 0,
          },
          gender: {
               type: String,
               enum: ['male', 'female', 'non-binary', 'trans', 'other'],
               default: 'male',
          },
          location: {
               type: { type: String, enum: ['Point'], default: 'Point' },
               coordinates: { type: [Number], required: false }, // [longitude, latitude]
          },
          password: {
               type: String,
               required: false,
               select: false,
               minlength: 8,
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
          images: {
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
          activities: {
               type: [String],
               default: [],
          },
          creativity: {
               type: [String],
               default: [],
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
          verified: {
               type: Boolean,
               default: false,
          },
          isDeleted: {
               type: Boolean,
               default: false,
          },
          // OAuth fields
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
     return await User.findOne({ contact });
};
// Password Matching
userSchema.statics.isMatchPassword = async (password: string, hashPassword: string): Promise<boolean> => {
     return await bcrypt.compare(password, hashPassword);
};

// Pre-Save Hook for Hashing Password & Checking Email Uniqueness
userSchema.pre('save', async function (next) {
     // Only check email uniqueness if this is a new user or email is being changed
     if (this.isNew || this.isModified('email')) {
          const existingUser = await User.findOne({ email: this.get('email') });
          if (existingUser && existingUser._id.toString() !== this._id.toString()) {
               throw new AppError(StatusCodes.BAD_REQUEST, 'Email already exists!');
          }
     }

     // Only hash password if it's provided and modified
     if (this.password && this.isModified('password')) {
          this.password = await bcrypt.hash(this.password, Number(config.bcrypt_salt_rounds));
     }

     // Auto-verify OAuth users
     if (this.oauthProvider && !this.verified) {
          this.verified = true;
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
export const User = model<IUser, UserModel>('User', userSchema);
