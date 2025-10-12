import { Types } from 'mongoose';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { TasteNeighbor } from '../taste-profile/taste-neighbors.model';
import { User } from '../user/user.model';
import { IPhotoFeedback } from '../photo-feedback/photo-feedback.interface';
import { ITasteProfile } from '../taste-profile/taste-profile.interface';

interface IMatrixFactorizationResult {
     user_vectors: Map<string, number[]>;
     item_vectors: Map<string, number[]>;
     iterations: number;
     final_error: number;
}

interface IUserSimilarity {
     user_id: string;
     similarity_score: number;
}

class RecommendationEngineService {
     private readonly VECTOR_DIMENSIONS = 50; // Latent factors for matrix factorization
     private readonly LEARNING_RATE = 0.01;
     private readonly REGULARIZATION = 0.01;
     private readonly MAX_ITERATIONS = 100;
     private readonly CONVERGENCE_THRESHOLD = 0.001;
     private readonly MIN_RATINGS_FOR_PROFILE = 20;
     private readonly SIMILARITY_THRESHOLD = 0.1;

     /**
      * Main function to update taste profiles using collaborative filtering
      */
     async updateTasteProfiles(): Promise<void> {
          try {
               console.log('Starting taste profile update...');

               // Get all feedback data
               const feedbackData = await this.getAllFeedbackData();

               if (feedbackData.length < 100) {
                    console.log('Insufficient feedback data for matrix factorization');
                    return;
               }

               // Perform matrix factorization
               const matrixResult = await this.performMatrixFactorization(feedbackData);

               // Update taste profiles in database
               await this.updateTasteProfilesInDB(matrixResult);

               // Calculate and update user similarities
               await this.updateUserSimilarities();

               console.log('Taste profile update completed successfully');
          } catch (error) {
               console.error('Error updating taste profiles:', error);
               throw error;
          }
     }

     /**
      * Get all feedback data for matrix factorization
      */
     private async getAllFeedbackData(): Promise<IPhotoFeedback[]> {
          return await PhotoFeedback.find({
               attention_check_flag: { $ne: true },
          }).lean();
     }

     /**
      * Perform collaborative filtering using matrix factorization
      */
     private async performMatrixFactorization(feedbackData: IPhotoFeedback[]): Promise<IMatrixFactorizationResult> {
          // Create user and item mappings
          const userIds = [...new Set(feedbackData.map((f) => f.viewer_id.toString()))];
          const itemIds = [...new Set(feedbackData.map((f) => f.candidate_id.toString()))];

          // Initialize random vectors
          const userVectors = new Map<string, number[]>();
          const itemVectors = new Map<string, number[]>();

          userIds.forEach((userId) => {
               userVectors.set(userId, this.initializeRandomVector());
          });

          itemIds.forEach((itemId) => {
               itemVectors.set(itemId, this.initializeRandomVector());
          });

          // Create rating matrix from feedback
          const ratingMatrix = this.createRatingMatrix(feedbackData);

          let previousError = Infinity;
          let iterations = 0;

          // Gradient descent optimization
          for (iterations = 0; iterations < this.MAX_ITERATIONS; iterations++) {
               let totalError = 0;
               let ratingCount = 0;

               for (const [userId, userRatings] of ratingMatrix) {
                    const userVector = userVectors.get(userId)!;

                    for (const [itemId, rating] of userRatings) {
                         const itemVector = itemVectors.get(itemId)!;

                         // Predict rating
                         const prediction = this.dotProduct(userVector, itemVector);
                         const error = rating - prediction;

                         totalError += error * error;
                         ratingCount++;

                         // Update vectors using gradient descent
                         for (let f = 0; f < this.VECTOR_DIMENSIONS; f++) {
                              const userFeature = userVector[f];
                              const itemFeature = itemVector[f];

                              userVector[f] += this.LEARNING_RATE * (error * itemFeature - this.REGULARIZATION * userFeature);
                              itemVector[f] += this.LEARNING_RATE * (error * userFeature - this.REGULARIZATION * itemFeature);
                         }
                    }
               }

               const rmse = Math.sqrt(totalError / ratingCount);

               if (Math.abs(previousError - rmse) < this.CONVERGENCE_THRESHOLD) {
                    console.log(`Converged after ${iterations + 1} iterations with RMSE: ${rmse}`);
                    break;
               }

               previousError = rmse;
          }

          return {
               user_vectors: userVectors,
               item_vectors: itemVectors,
               iterations: iterations + 1,
               final_error: previousError,
          };
     }

     /**
      * Create rating matrix from feedback data
      */
     private createRatingMatrix(feedbackData: IPhotoFeedback[]): Map<string, Map<string, number>> {
          const matrix = new Map<string, Map<string, number>>();

          feedbackData.forEach((feedback) => {
               const userId = feedback.viewer_id.toString();
               const itemId = feedback.candidate_id.toString();

               // Combine attractiveness and would_date into a single rating (0-2 scale)
               const combinedRating = feedback.attractiveness + feedback.would_date;

               if (!matrix.has(userId)) {
                    matrix.set(userId, new Map());
               }

               // Average multiple ratings for the same user-item pair
               const userRatings = matrix.get(userId)!;
               const existingRating = userRatings.get(itemId);

               if (existingRating !== undefined) {
                    userRatings.set(itemId, (existingRating + combinedRating) / 2);
               } else {
                    userRatings.set(itemId, combinedRating);
               }
          });

          return matrix;
     }

     /**
      * Initialize random vector for matrix factorization
      */
     private initializeRandomVector(): number[] {
          const vector = [];
          for (let i = 0; i < this.VECTOR_DIMENSIONS; i++) {
               vector.push((Math.random() - 0.5) * 0.1); // Small random values
          }
          return vector;
     }

     /**
      * Calculate dot product of two vectors
      */
     private dotProduct(vectorA: number[], vectorB: number[]): number {
          let sum = 0;
          for (let i = 0; i < vectorA.length; i++) {
               sum += vectorA[i] * vectorB[i];
          }
          return sum;
     }

     /**
      * Update taste profiles in database
      */
     private async updateTasteProfilesInDB(matrixResult: IMatrixFactorizationResult): Promise<void> {
          const bulkOps: any[] = [];

          for (const [userId, tasteVector] of matrixResult.user_vectors) {
               // Get user's rating statistics
               const ratingsGiven = await PhotoFeedback.countDocuments({ viewer_id: new Types.ObjectId(userId) });
               const ratingsReceived = await PhotoFeedback.countDocuments({ candidate_id: new Types.ObjectId(userId) });

               // Get appeal vector if user is also a candidate
               const appealVector = matrixResult.item_vectors.get(userId) || new Array(this.VECTOR_DIMENSIONS).fill(0);

               // Calculate confidence score
               const confidenceScore = this.calculateConfidenceScore(ratingsGiven, ratingsReceived, tasteVector, appealVector);

               bulkOps.push({
                    updateOne: {
                         filter: { user_id: new Types.ObjectId(userId) },
                         update: {
                              $set: {
                                   taste_vector: tasteVector,
                                   appeal_vector: appealVector,
                                   total_ratings_given: ratingsGiven,
                                   total_ratings_received: ratingsReceived,
                                   confidence_score: confidenceScore,
                                   cold_start_completed: ratingsGiven >= this.MIN_RATINGS_FOR_PROFILE,
                                   last_updated: new Date(),
                                   version: Date.now(),
                              },
                         },
                         upsert: true,
                    },
               });
          }

          if (bulkOps.length > 0) {
               await TasteProfile.bulkWrite(bulkOps);
               console.log(`Updated ${bulkOps.length} taste profiles`);
          }
     }

     /**
      * Calculate confidence score based on ratings and vector quality
      */
     private calculateConfidenceScore(ratingsGiven: number, ratingsReceived: number, tasteVector: number[], appealVector: number[]): number {
          const ratingsFactor = Math.min(1, (ratingsGiven + ratingsReceived) / 100);
          const vectorMagnitude = Math.sqrt(tasteVector.reduce((sum, val) => sum + val * val, 0));
          const vectorFactor = Math.min(1, vectorMagnitude / 5);

          return Math.round((ratingsFactor * 0.7 + vectorFactor * 0.3) * 100) / 100;
     }

     /**
      * Update user similarities using cosine similarity
      */
     private async updateUserSimilarities(): Promise<void> {
          const profiles = await TasteProfile.find({
               cold_start_completed: true,
               confidence_score: { $gte: 0.3 },
          }).lean();

          const bulkOps: any[] = [];

          for (let i = 0; i < profiles.length; i++) {
               const userProfile = profiles[i];
               const similarities: IUserSimilarity[] = [];

               for (let j = 0; j < profiles.length; j++) {
                    if (i === j) continue;

                    const otherProfile = profiles[j];
                    const similarity = this.calculateCosineSimilarity(userProfile.taste_vector, otherProfile.taste_vector);

                    if (similarity > this.SIMILARITY_THRESHOLD) {
                         similarities.push({
                              user_id: otherProfile.user_id.toString(),
                              similarity_score: similarity,
                         });
                    }
               }

               // Sort by similarity and keep top 50 neighbors
               similarities.sort((a, b) => b.similarity_score - a.similarity_score);
               const topNeighbors = similarities.slice(0, 50);

               // Prepare bulk operations for neighbors
               topNeighbors.forEach((neighbor) => {
                    bulkOps.push({
                         updateOne: {
                              filter: {
                                   user_id: userProfile.user_id,
                                   neighbor_id: new Types.ObjectId(neighbor.user_id),
                              },
                              update: {
                                   $set: {
                                        similarity_score: neighbor.similarity_score,
                                        last_calculated: new Date(),
                                   },
                              },
                              upsert: true,
                         },
                    });
               });
          }

          if (bulkOps.length > 0) {
               await TasteNeighbor.bulkWrite(bulkOps);
               console.log(`Updated ${bulkOps.length} neighbor relationships`);
          }
     }

     /**
      * Calculate cosine similarity between two vectors
      */
     private calculateCosineSimilarity(vectorA: number[], vectorB: number[]): number {
          const dotProduct = this.dotProduct(vectorA, vectorB);
          const magnitudeA = Math.sqrt(vectorA.reduce((sum, val) => sum + val * val, 0));
          const magnitudeB = Math.sqrt(vectorB.reduce((sum, val) => sum + val * val, 0));

          if (magnitudeA === 0 || magnitudeB === 0) return 0;

          return dotProduct / (magnitudeA * magnitudeB);
     }

     /**
      * Get personalized photo recommendations for a user
      */
     async getPersonalizedRecommendations(userId: string, limit: number = 20): Promise<string[]> {
          const userProfile = await TasteProfile.findOne({ user_id: new Types.ObjectId(userId) });

          if (!userProfile || !userProfile.cold_start_completed) {
               // Return random recommendations for cold start users
               return await this.getRandomRecommendations(userId, limit);
          }

          // Get user's neighbors
          const neighbors = await TasteNeighbor.find({ user_id: new Types.ObjectId(userId) })
               .sort({ similarity_score: -1 })
               .limit(20)
               .lean();

          if (neighbors.length === 0) {
               return await this.getRandomRecommendations(userId, limit);
          }

          // Get candidates that neighbors liked
          const neighborIds = neighbors.map((n) => n.neighbor_id);
          const neighborFeedback = await PhotoFeedback.find({
               viewer_id: { $in: neighborIds },
               attractiveness: 1,
               would_date: 1,
          }).lean();

          // Score candidates based on neighbor preferences
          const candidateScores = new Map<string, number>();

          neighborFeedback.forEach((feedback) => {
               const candidateId = feedback.candidate_id.toString();
               const neighbor = neighbors.find((n) => n.neighbor_id.toString() === feedback.viewer_id.toString());

               if (neighbor) {
                    const currentScore = candidateScores.get(candidateId) || 0;
                    candidateScores.set(candidateId, currentScore + neighbor.similarity_score);
               }
          });

          // Filter out users already rated and self
          const alreadyRated = await PhotoFeedback.find({ viewer_id: new Types.ObjectId(userId) }).distinct('candidate_id');

          const alreadyRatedSet = new Set([userId, ...alreadyRated.map((id) => id.toString())]);

          // Sort and return top recommendations
          const recommendations = Array.from(candidateScores.entries())
               .filter(([candidateId]) => !alreadyRatedSet.has(candidateId))
               .sort(([, scoreA], [, scoreB]) => scoreB - scoreA)
               .slice(0, limit)
               .map(([candidateId]) => candidateId);

          // Fill remaining slots with random recommendations if needed
          if (recommendations.length < limit) {
               const randomRecs = await this.getRandomRecommendations(userId, limit - recommendations.length, alreadyRatedSet);
               recommendations.push(...randomRecs);
          }

          return recommendations;
     }

     /**
      * Get random recommendations for cold start or fallback
      */
     private async getRandomRecommendations(userId: string, limit: number, excludeSet?: Set<string>): Promise<string[]> {
          const exclude = excludeSet || new Set([userId]);

          // Get users who have photos and are not in exclude set
          const candidates = await User.aggregate([
               {
                    $match: {
                         _id: { $nin: Array.from(exclude).map((id) => new Types.ObjectId(id)) },
                         photos: { $exists: true, $not: { $size: 0 } },
                    },
               },
               { $sample: { size: limit * 2 } }, // Get more than needed for filtering
               { $project: { _id: 1 } },
          ]);

          return candidates.slice(0, limit).map((c) => c._id.toString());
     }

     /**
      * Predict rating for a user-candidate pair
      */
     async predictRating(viewerId: string, candidateId: string): Promise<number> {
          const viewerProfile = await TasteProfile.findOne({ user_id: new Types.ObjectId(viewerId) });
          const candidateProfile = await TasteProfile.findOne({ user_id: new Types.ObjectId(candidateId) });

          if (!viewerProfile || !candidateProfile || !viewerProfile.cold_start_completed) {
               return 0.5; // Default neutral prediction
          }

          // Calculate prediction using dot product of taste and appeal vectors
          const prediction = this.dotProduct(viewerProfile.taste_vector, candidateProfile.appeal_vector);

          // Normalize to 0-1 range using sigmoid function
          return 1 / (1 + Math.exp(-prediction));
     }
}

export const RecommendationEngine = new RecommendationEngineService();
