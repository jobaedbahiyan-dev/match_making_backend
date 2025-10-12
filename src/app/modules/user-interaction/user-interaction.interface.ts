import { Document, Model, Types } from 'mongoose';

export interface IUserInteraction {
     user_id: Types.ObjectId;
     target_user_id: Types.ObjectId;
     action: 'pass' | 'discover' | 'like' | 'super_like';
     timestamp: Date;
     match_score?: number; // The score when this interaction happened
     session_id?: string; // To track interaction sessions
}

export interface IUserInteractionDocument extends IUserInteraction, Document {}

export interface IUserInteractionModel extends Model<IUserInteractionDocument> {
     // Static methods
     getPassedUsers(userId: string): Promise<string[]>;
     getDiscoveredUsers(userId: string): Promise<string[]>;
     hasUserInteracted(userId: string, targetUserId: string): Promise<boolean>;
     getInteractionHistory(userId: string, limit?: number): Promise<IUserInteractionDocument[]>;
     recordInteraction(userId: string, targetUserId: string, action: 'pass' | 'discover' | 'like' | 'super_like', matchScore?: number): Promise<IUserInteractionDocument>;
}

export interface IMatchCandidate {
     _id: string;
     firstName: string;
     lastName: string;
     age: number;
     images: string[];
     location: {
          type: 'Point';
          coordinates: [number, number];
     };
     interests?: any;
     aboutMe?: string;
     match_score: number;
     distance_km: number;
     compatibility_factors: {
          location_score: number;
          interest_score: number;
          age_preference_score: number;
          lifestyle_score: number;
     };
}

export interface IMatchFilters {
     age_range?: {
          min: number;
          max: number;
     };
     max_distance_km?: number;
     gender_preference?: string;
     interests?: string[];
     lifestyle_preferences?: string[];
}
