import { Document, Model } from 'mongoose';
import { Types } from 'mongoose';

export interface IMatch {
     user_a: Types.ObjectId; // First user in the match
     user_b: Types.ObjectId; // Second user in the match
     user_a_to_b_score: number; // Probability that user_a will like user_b (0-1)
     user_b_to_a_score: number; // Probability that user_b will like user_a (0-1)
     mutual_attraction_score: number; // Product of both scores
     match_strength: 'low' | 'medium' | 'high' | 'very_high';
     prediction_confidence: number; // How confident we are in this prediction (0-1)
     last_calculated: Date;
     algorithm_version: string; // Track which algorithm version was used
     factors: {
          looks_influence: number; // How much physical attraction influenced the score
          taste_similarity: number; // Taste vector similarity score
          appeal_match: number; // How well user_a's taste matches user_b's appeal
          neighbor_influence: number; // Influence from similar users' ratings
     };
     status: 'predicted' | 'mutual_like' | 'one_sided' | 'mutual_pass' | 'expired';
     expires_at?: Date; // When this prediction expires and needs recalculation
}

export interface IMatchDocument extends IMatch, Document {}

export interface IMatchModel extends Model<IMatchDocument> {
     // Static methods
     findMatchBetweenUsers(userA: string, userB: string): Promise<IMatchDocument | null>;
     getTopMatchesForUser(userId: string, limit?: number, minScore?: number): Promise<IMatchDocument[]>;
     updateMatchScore(userA: string, userB: string, scoreAtoB: number, scoreBtoA: number, factors: any): Promise<IMatchDocument>;
     getExpiredMatches(daysOld?: number): Promise<IMatchDocument[]>;
     getMatchesByStrength(strength: string, limit?: number): Promise<IMatchDocument[]>;
     getMutualMatches(userId: string): Promise<IMatchDocument[]>;
}

// For API responses
export interface IMatchResponse {
     success: boolean;
     message: string;
     data?: IMatch | IMatch[];
}

// For match recommendations
export interface IMatchRecommendation {
     user: {
          _id: string;
          firstName: string;
          lastName: string;
          images: string[];
          age: number;
          location?: any;
     };
     match_score: number;
     match_strength: string;
     prediction_confidence: number;
     factors: {
          looks_influence: number;
          taste_similarity: number;
          appeal_match: number;
          neighbor_influence: number;
     };
}

// For batch match calculations
export interface IBatchMatchCalculation {
     user_id: string;
     candidate_ids: string[];
     algorithm_version: string;
}

// For match statistics
export interface IMatchStats {
     total_matches: number;
     high_confidence_matches: number;
     mutual_matches: number;
     average_score: number;
     score_distribution: {
          low: number;
          medium: number;
          high: number;
          very_high: number;
     };
}
