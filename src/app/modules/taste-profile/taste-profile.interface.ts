import { Document, Model } from 'mongoose';
import { Types } from 'mongoose';

// Vector dimensions for taste and appeal profiles
export const VECTOR_DIMENSIONS = 50; // Can be adjusted based on matrix factorization requirements

export interface ITasteProfile {
     user_id: Types.ObjectId;
     taste_vector: number[]; // User's taste fingerprint - what they tend to like
     appeal_vector: number[]; // User's appeal fingerprint - how they are perceived
     total_ratings_given: number; // Number of ratings this user has provided
     total_ratings_received: number; // Number of ratings this user has received
     last_updated: Date;
     version: number; // For tracking model updates
     confidence_score: number; // How confident we are in this profile (0-1)
     cold_start_completed: boolean; // Whether user has completed minimum 20 ratings
}

export interface ITasteProfileDocument extends ITasteProfile, Document {}

export interface ITasteProfileModel extends Model<ITasteProfileDocument> {
     // Static methods
     findByUserId(userId: string): Promise<ITasteProfileDocument | null>;
     updateTasteVector(userId: string, vector: number[]): Promise<ITasteProfileDocument>;
     updateAppealVector(userId: string, vector: number[]): Promise<ITasteProfileDocument>;
     findSimilarTasteProfiles(userId: string, limit?: number): Promise<ISimilarProfile[]>;
     getColdStartUsers(): Promise<ITasteProfileDocument[]>;
     getActiveProfiles(minConfidence?: number): Promise<ITasteProfileDocument[]>;
}

// For similarity calculations
export interface ISimilarProfile {
     user_id: Types.ObjectId;
     similarity_score: number;
     taste_vector: number[];
}

// For neighbor calculations
export interface ITasteNeighbor {
     user_id: Types.ObjectId;
     neighbor_id: Types.ObjectId;
     similarity_score: number;
     last_calculated: Date;
}

// For API responses
export interface ITasteProfileResponse {
     success: boolean;
     message: string;
     data?: ITasteProfile | ITasteProfile[];
}

// For profile updates
export interface IUpdateTasteProfile {
     taste_vector?: number[];
     appeal_vector?: number[];
     confidence_score?: number;
     cold_start_completed?: boolean;
}

// For batch profile operations
export interface IBatchProfileUpdate {
     profiles: {
          user_id: string;
          taste_vector?: number[];
          appeal_vector?: number[];
          confidence_score?: number;
     }[];
}
