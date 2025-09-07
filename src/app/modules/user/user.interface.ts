import { Model } from 'mongoose';
import { USER_ROLES } from '../../../enums/user';

export interface ILocation {
     type: 'Point';
     coordinates: [number, number]; // [ longitude, latitude ]
}
export type WorkStatus = "student" | "employed" | "self_employed" | "seeking" | "homemaker" | "retired" | "other";
export type EducationLevel =
     | "High School"
     | "Diploma"
     | "Bachelors"
     | "Masters"
     | "PhD"
     | "Other";

export type ZodiacSign =
     | "Aries"
     | "Taurus"
     | "Gemini"
     | "Cancer"
     | "Leo"
     | "Virgo"
     | "Libra"
     | "Scorpio"
     | "Sagittarius"
     | "Capricorn"
     | "Aquarius"
     | "Pisces";

/** Education + job */
export interface EduJob {
     educationLevel?: EducationLevel;
     jobTitle?: string;
     annualIncome?: number;
}

// lifestyle
export interface Lifestyle {
     sleepingStyle?: string;
     loveStyle?: string;
     weekends?: string;
     traveling?: string;
     homeEnvironment?: string;
     livingSpace?: string;
}
// Habits 
export interface Habits {
     communicationStyle?: string[]
     workout?: string
     eatingStyle?: string[],
     socialMedia?: string,
     smokeOrDrink?: string,
     newExercise?: string,
}

export interface BodyStats {
     heightCm?: number;
     weightKg?: number;
}
export type IUser = {
     firstName: string;
     lastName: string;
     role: USER_ROLES;
     name?: string;
     email: string;
     password?: string;
     googleId?: string;
     facebookId?: string;
     oauthProvider?: 'google' | 'facebook';
     phone?: string;
     image?: string[];
     isDeleted: boolean;
     age: number;
     bodyImage: string;
     headShotImage: string;
     personalityImage: string;
     gender: "male" | "female" | "non-binary" | "trans" | "other";
     location: ILocation;
     status: 'active' | 'blocked';
     isVerified: boolean;
     profileCompletionPercentage: number;

     likeToMeet: string[];
     relationType: string;
     body?: BodyStats;
     habits?: Habits;
     eduJob?: EduJob;
     personalTraitsInspire: string[];
     religion: string;
     zodiacSign?: ZodiacSign;
     lifestyle?: Lifestyle;
     beliefsOtherText?: string;
     address: string;
     traitsOtherText?: string;
     activities?: string[];
     creativity: string[],
     aboutMe: string;
     authentication?: {
          oneTimeCode: number;
          expireAt: Date;
     };
};

export type UserModel = {
     isExistUserById(id: string): any;
     isExistUserByEmail(email: string): any;
     isExistUserByPhone(contact: string): any;
     isMatchPassword(password: string, hashPassword: string): boolean;
} & Model<IUser>;
