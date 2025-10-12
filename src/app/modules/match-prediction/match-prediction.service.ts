import { Types } from 'mongoose';
import { Match } from '../match/match.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { TasteNeighbor } from '../taste-profile/taste-neighbors.model';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import { User } from '../user/user.model';
import { RecommendationEngine } from '../recommendation/recommendation-engine.service';
import { IMatch, IMatchRecommendation, IMatchStats } from '../match/match.interface';

interface IMatchFactors {
     looks: number;
     taste: number;
     appeal: number;
     neighbor_influence: number;
}

interface IPredictionResult {
     user_a_to_b_score: number;
     user_b_to_a_score: number;
     mutual_attraction_score: number;
     match_strength: 'low' | 'medium' | 'high';
     prediction_confidence: number;
     factors: IMatchFactors;
}

class MatchPredictionService {
     private readonly LOOKS_WEIGHT = 0.2; // Cap looks influence at 20%
     private readonly TASTE_WEIGHT = 0.4;
     private readonly APPEAL_WEIGHT = 0.3;
     private readonly NEIGHBOR_WEIGHT = 0.1;
     private readonly ALGORITHM_VERSION = '1.0';
     private readonly MATCH_EXPIRY_DAYS = 7;
     private readonly HIGH_MATCH_THRESHOLD = 0.7;
     private readonly MEDIUM_MATCH_THRESHOLD = 0.4;

     /**
      * Calculate match prediction between two users
      */
     async calculateMatchPrediction(userAId: string, userBId: string): Promise<IPredictionResult> {
          try {
               // Get user profiles
               const [profileA, profileB] = await Promise.all([TasteProfile.findOne({ user_id: new Types.ObjectId(userAId) }), TasteProfile.findOne({ user_id: new Types.ObjectId(userBId) })]);

               // Calculate directional scores
               const userAToB = await this.calculateDirectionalScore(userAId, userBId, profileA, profileB);
               const userBToA = await this.calculateDirectionalScore(userBId, userAId, profileB, profileA);

               // Calculate mutual attraction score
               const mutualScore = Math.sqrt(userAToB.score * userBToA.score);

               // Determine match strength
               const matchStrength = this.determineMatchStrength(mutualScore);

               // Calculate overall confidence
               const confidence = (userAToB.confidence + userBToA.confidence) / 2;

               // Combine factors
               const factors: IMatchFactors = {
                    looks: (userAToB.factors.looks + userBToA.factors.looks) / 2,
                    taste: (userAToB.factors.taste + userBToA.factors.taste) / 2,
                    appeal: (userAToB.factors.appeal + userBToA.factors.appeal) / 2,
                    neighbor_influence: (userAToB.factors.neighbor_influence + userBToA.factors.neighbor_influence) / 2,
               };

               return {
                    user_a_to_b_score: userAToB.score,
                    user_b_to_a_score: userBToA.score,
                    mutual_attraction_score: mutualScore,
                    match_strength: matchStrength,
                    prediction_confidence: confidence,
                    factors,
               };
          } catch (error) {
               console.error('Error calculating match prediction:', error);
               throw error;
          }
     }

     /**
      * Calculate directional attraction score (A -> B)
      */
     private async calculateDirectionalScore(viewerId: string, candidateId: string, viewerProfile: any, candidateProfile: any): Promise<{ score: number; confidence: number; factors: IMatchFactors }> {
          const factors: IMatchFactors = {
               looks: 0,
               taste: 0,
               appeal: 0,
               neighbor_influence: 0,
          };

          let totalScore = 0;
          let confidenceSum = 0;
          let factorCount = 0;

          // 1. Looks factor - based on direct photo ratings
          const looksScore = await this.calculateLooksScore(viewerId, candidateId);
          if (looksScore.available) {
               factors.looks = looksScore.score;
               totalScore += looksScore.score * this.LOOKS_WEIGHT;
               confidenceSum += looksScore.confidence;
               factorCount++;
          }

          // 2. Taste-Appeal factor - collaborative filtering prediction
          if (viewerProfile && candidateProfile && viewerProfile.cold_start_completed) {
               const tasteScore = await this.calculateTasteAppealScore(viewerProfile, candidateProfile);
               factors.taste = tasteScore.taste;
               factors.appeal = tasteScore.appeal;

               totalScore += tasteScore.taste * this.TASTE_WEIGHT;
               totalScore += tasteScore.appeal * this.APPEAL_WEIGHT;
               confidenceSum += tasteScore.confidence * 2; // Count for both taste and appeal
               factorCount += 2;
          }

          // 3. Neighbor influence - what similar users think
          const neighborScore = await this.calculateNeighborInfluence(viewerId, candidateId);
          if (neighborScore.available) {
               factors.neighbor_influence = neighborScore.score;
               totalScore += neighborScore.score * this.NEIGHBOR_WEIGHT;
               confidenceSum += neighborScore.confidence;
               factorCount++;
          }

          // Normalize weights if some factors are missing
          const availableWeight =
               (looksScore.available ? this.LOOKS_WEIGHT : 0) +
               (viewerProfile?.cold_start_completed ? this.TASTE_WEIGHT + this.APPEAL_WEIGHT : 0) +
               (neighborScore.available ? this.NEIGHBOR_WEIGHT : 0);

          const normalizedScore = availableWeight > 0 ? totalScore / availableWeight : 0.5;
          const confidence = factorCount > 0 ? confidenceSum / factorCount : 0.1;

          return {
               score: Math.max(0, Math.min(1, normalizedScore)),
               confidence: Math.max(0, Math.min(1, confidence)),
               factors,
          };
     }

     /**
      * Calculate looks-based score from direct photo ratings
      */
     private async calculateLooksScore(
          viewerId: string,
          candidateId: string,
     ): Promise<{
          score: number;
          confidence: number;
          available: boolean;
     }> {
          // Check if viewer has rated candidate directly
          const directRating = await PhotoFeedback.findOne({
               viewer_id: new Types.ObjectId(viewerId),
               candidate_id: new Types.ObjectId(candidateId),
          });

          if (directRating) {
               const combinedRating = (directRating.attractiveness + directRating.would_date) / 2;
               return {
                    score: combinedRating,
                    confidence: 1.0,
                    available: true,
               };
          }

          // Get candidate's average attractiveness rating
          const avgRating = await PhotoFeedback.aggregate([
               { $match: { candidate_id: new Types.ObjectId(candidateId) } },
               {
                    $group: {
                         _id: null,
                         avg_attractiveness: { $avg: '$attractiveness' },
                         avg_would_date: { $avg: '$would_date' },
                         count: { $sum: 1 },
                    },
               },
          ]);

          if (avgRating.length > 0 && avgRating[0].count >= 5) {
               const combinedAvg = (avgRating[0].avg_attractiveness + avgRating[0].avg_would_date) / 2;
               const confidence = Math.min(1, avgRating[0].count / 20); // Higher confidence with more ratings

               return {
                    score: combinedAvg,
                    confidence,
                    available: true,
               };
          }

          return { score: 0.5, confidence: 0.1, available: false };
     }

     /**
      * Calculate taste-appeal score using collaborative filtering
      */
     private async calculateTasteAppealScore(
          viewerProfile: any,
          candidateProfile: any,
     ): Promise<{
          taste: number;
          appeal: number;
          confidence: number;
     }> {
          // Use dot product of taste and appeal vectors
          const tasteAppealScore = this.dotProduct(viewerProfile.taste_vector, candidateProfile.appeal_vector);

          // Normalize using sigmoid function
          const normalizedScore = 1 / (1 + Math.exp(-tasteAppealScore));

          // Confidence based on both profiles' confidence scores
          const confidence = (viewerProfile.confidence_score + candidateProfile.confidence_score) / 2;

          return {
               taste: normalizedScore,
               appeal: normalizedScore, // Same score for both in this implementation
               confidence,
          };
     }

     /**
      * Calculate neighbor influence score
      */
     private async calculateNeighborInfluence(
          viewerId: string,
          candidateId: string,
     ): Promise<{
          score: number;
          confidence: number;
          available: boolean;
     }> {
          // Get viewer's neighbors
          const neighbors = await TasteNeighbor.find({ user_id: new Types.ObjectId(viewerId) })
               .sort({ similarity_score: -1 })
               .limit(10)
               .lean();

          if (neighbors.length === 0) {
               return { score: 0.5, confidence: 0.1, available: false };
          }

          // Get neighbor ratings for the candidate
          const neighborRatings = await PhotoFeedback.find({
               viewer_id: { $in: neighbors.map((n) => n.neighbor_id) },
               candidate_id: new Types.ObjectId(candidateId),
          }).lean();

          if (neighborRatings.length === 0) {
               return { score: 0.5, confidence: 0.1, available: false };
          }

          // Calculate weighted average based on neighbor similarity
          let weightedSum = 0;
          let totalWeight = 0;

          neighborRatings.forEach((rating) => {
               const neighbor = neighbors.find((n) => n.neighbor_id.toString() === rating.viewer_id.toString());
               if (neighbor) {
                    const ratingScore = (rating.attractiveness + rating.would_date) / 2;
                    const weight = neighbor.similarity_score;

                    weightedSum += ratingScore * weight;
                    totalWeight += weight;
               }
          });

          const score = totalWeight > 0 ? weightedSum / totalWeight : 0.5;
          const confidence = Math.min(1, neighborRatings.length / 5); // Higher confidence with more neighbor ratings

          return {
               score,
               confidence,
               available: true,
          };
     }

     /**
      * Determine match strength based on mutual attraction score
      */
     private determineMatchStrength(mutualScore: number): 'low' | 'medium' | 'high' {
          if (mutualScore >= this.HIGH_MATCH_THRESHOLD) return 'high';
          if (mutualScore >= this.MEDIUM_MATCH_THRESHOLD) return 'medium';
          return 'low';
     }

     /**
      * Calculate dot product of two vectors
      */
     private dotProduct(vectorA: number[], vectorB: number[]): number {
          let sum = 0;
          for (let i = 0; i < Math.min(vectorA.length, vectorB.length); i++) {
               sum += vectorA[i] * vectorB[i];
          }
          return sum;
     }

     /**
      * Save or update match prediction in database
      */
     async saveMatchPrediction(userAId: string, userBId: string, prediction: IPredictionResult): Promise<IMatch> {
          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + this.MATCH_EXPIRY_DAYS);

          const matchData = {
               user_a: new Types.ObjectId(userAId),
               user_b: new Types.ObjectId(userBId),
               user_a_to_b_score: prediction.user_a_to_b_score,
               user_b_to_a_score: prediction.user_b_to_a_score,
               mutual_attraction_score: prediction.mutual_attraction_score,
               match_strength: prediction.match_strength,
               prediction_confidence: prediction.prediction_confidence,
               last_calculated: new Date(),
               algorithm_version: this.ALGORITHM_VERSION,
               factors: prediction.factors,
               status: 'active',
               expires_at: expiresAt,
          };

          const result = await Match.findOneAndUpdate(
               {
                    $or: [
                         { user_a: new Types.ObjectId(userAId), user_b: new Types.ObjectId(userBId) },
                         { user_a: new Types.ObjectId(userBId), user_b: new Types.ObjectId(userAId) },
                    ],
               },
               matchData,
               { upsert: true, new: true },
          );

          return result;
     }

     /**
      * Get top matches for a user
      */
     async getTopMatchesForUser(userId: string, limit: number = 20): Promise<IMatchRecommendation[]> {
          const matches = await Match.find({
               $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
               status: 'predicted',
               expires_at: { $gt: new Date() },
          })
               .sort({ mutual_attraction_score: -1 })
               .limit(limit)
               .populate('user_a user_b', 'firstName lastName images age location')
               .lean();

          return matches.map((match) => {
               const isUserA = match.user_a._id.toString() === userId;
               const otherUser: any = isUserA ? match.user_b : match.user_a;

               return {
                    user: {
                         _id: otherUser._id.toString(),
                         firstName: otherUser.firstName || '',
                         lastName: otherUser.lastName || '',
                         images: otherUser.images || [],
                         age: otherUser.age || 0,
                         location: otherUser.location,
                    },
                    match_score: match.mutual_attraction_score,
                    match_strength: match.match_strength,
                    prediction_confidence: match.prediction_confidence,
                    factors: {
                         looks_influence: match.factors.looks_influence,
                         taste_similarity: match.factors.taste_similarity,
                         appeal_match: match.factors.appeal_match,
                         neighbor_influence: match.factors.neighbor_influence,
                    },
               };
          });
     }

     /**
      * Batch calculate matches for multiple users
      */
     async batchCalculateMatches(userIds: string[], targetUserIds?: string[]): Promise<void> {
          const targets = targetUserIds || userIds;
          const bulkOps = [];

          for (const userId of userIds) {
               for (const targetId of targets) {
                    if (userId === targetId) continue;

                    try {
                         const prediction = await this.calculateMatchPrediction(userId, targetId);

                         const expiresAt = new Date();
                         expiresAt.setDate(expiresAt.getDate() + this.MATCH_EXPIRY_DAYS);

                         bulkOps.push({
                              updateOne: {
                                   filter: {
                                        $or: [
                                             { user_a: new Types.ObjectId(userId), user_b: new Types.ObjectId(targetId) },
                                             { user_a: new Types.ObjectId(targetId), user_b: new Types.ObjectId(userId) },
                                        ],
                                   },
                                   update: {
                                        $set: {
                                             user_a: new Types.ObjectId(userId),
                                             user_b: new Types.ObjectId(targetId),
                                             user_a_to_b_score: prediction.user_a_to_b_score,
                                             user_b_to_a_score: prediction.user_b_to_a_score,
                                             mutual_attraction_score: prediction.mutual_attraction_score,
                                             match_strength: prediction.match_strength,
                                             prediction_confidence: prediction.prediction_confidence,
                                             last_calculated: new Date(),
                                             algorithm_version: this.ALGORITHM_VERSION,
                                             factors: prediction.factors,
                                             status: 'active',
                                             expires_at: expiresAt,
                                        },
                                   },
                                   upsert: true,
                              },
                         });
                    } catch (error) {
                         console.error(`Error calculating match between ${userId} and ${targetId}:`, error);
                    }
               }
          }

          if (bulkOps.length > 0) {
               await Match.bulkWrite(bulkOps, { ordered: false });
               console.log(`Batch calculated ${bulkOps.length} match predictions`);
          }
     }

     /**
      * Get match statistics for a user
      */
     async getMatchStatistics(userId: string): Promise<IMatchStats> {
          const [totalMatches, highMatches, mediumMatches, lowMatches, mutualMatches] = await Promise.all([
               Match.countDocuments({
                    $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
                    status: 'active',
               }),
               Match.countDocuments({
                    $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
                    status: 'active',
                    match_strength: 'high',
               }),
               Match.countDocuments({
                    $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
                    status: 'active',
                    match_strength: 'medium',
               }),
               Match.countDocuments({
                    $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
                    status: 'active',
                    match_strength: 'low',
               }),
               Match.countDocuments({
                    $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
                    status: 'active',
                    mutual_attraction_score: { $gte: 0.6 },
               }),
          ]);

          const avgScore = await Match.aggregate([
               {
                    $match: {
                         $or: [{ user_a: new Types.ObjectId(userId) }, { user_b: new Types.ObjectId(userId) }],
                         status: 'active',
                    },
               },
               {
                    $group: {
                         _id: null,
                         avg_mutual_score: { $avg: '$mutual_attraction_score' },
                         avg_confidence: { $avg: '$prediction_confidence' },
                    },
               },
          ]);

          return {
               total_matches: totalMatches,
               high_confidence_matches: highMatches,
               mutual_matches: mutualMatches,
               average_score: avgScore[0]?.avg_mutual_score || 0,
               score_distribution: {
                    low: lowMatches,
                    medium: mediumMatches,
                    high: highMatches,
                    very_high: 0, // Add this if needed
               },
          };
     }

     /**
      * Clean up expired matches
      */
     async cleanupExpiredMatches(): Promise<number> {
          const result = await Match.deleteMany({
               expires_at: { $lt: new Date() },
          });

          console.log(`Cleaned up ${result.deletedCount} expired matches`);
          return result.deletedCount;
     }
}

export const MatchPrediction = new MatchPredictionService();
