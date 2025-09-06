import { Model } from 'mongoose';
import { USER_ROLES } from '../../../enums/user';

export interface ILocation {
     type: 'Point';
     coordinates: [number, number]; // [ longitude, latitude ]
}
export type IUser = {
     firstName: string;
     lastName: string;
     role: USER_ROLES;
     email: string;
     password?: string;
     image?: string;
     isDeleted: boolean;
     phone: string;
     age: number;
     headShot: string;
     body: string;
     personality: string;
     images: string[];
     gender: "male" | "female" | "non-binary" | "trans" | "other";
     location: ILocation;
     status: 'active' | 'blocked';
     verified: boolean;
     googleId?: string;
     facebookId?: string;
     oauthProvider?: 'google' | 'facebook';
     authentication?: {
          isResetPassword: boolean;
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
