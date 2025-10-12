import { model, Schema, Types } from 'mongoose';
import { IMatch, IMatchDocument, IMatchModel, IMatchRecommendation } from './match.interface';

const matchSchema = new Schema<IMatchDocument, IMatchModel>(
     {
          user_a: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true,
          },
          user_b: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true,
          },
          user_a_to_b_score: {
               type: Number,
               required: true,
               min: 0,
               max: 1,
               index: true,
          },
          user_b_to_a_score: {
               type: Number,
               required: true,
               min: 0,
               max: 1,
               index: true,
          },
          mutual_attraction_score: {
               type: Number,
               required: true,
               min: 0,
               max: 1,
               index: true,
          },
          match_strength: {
               type: String,
               enum: ['low', 'medium', 'high', 'very_high'],
               required: true,
               index: true,
          },
          prediction_confidence: {
               type: Number,
               required: true,
               min: 0,
               max: 1,
               index: true,
          },
          last_calculated: {
               type: Date,
               default: Date.now,
               index: true,
          },
          algorithm_version: {
               type: String,
               required: true,
               default: '1.0',
          },
          factors: {
               looks_influence: {
                    type: Number,
                    required: true,
                    min: 0,
                    max: 1,
               },
               taste_similarity: {
                    type: Number,
                    required: true,
                    min: 0,
                    max: 1,
               },
               appeal_match: {
                    type: Number,
                    required: true,
                    min: 0,
                    max: 1,
               },
               neighbor_influence: {
                    type: Number,
                    required: true,
                    min: 0,
                    max: 1,
               },
          },
          status: {
               type: String,
               enum: ['predicted', 'mutual_like', 'one_sided', 'mutual_pass', 'expired'],
               default: 'predicted',
               index: true,
          },
          expires_at: {
               type: Date,
               index: true,
               default: function () {
                    // Matches expire after 30 days by default
                    const expiry = new Date();
                    expiry.setDate(expiry.getDate() + 30);
                    return expiry;
               },
          },
     },
     {
          timestamps: true,
     },
);

// Compound indexes for efficient queries
matchSchema.index({ user_a: 1, user_b: 1 }, { unique: true }); // Prevent duplicate matches
matchSchema.index({ user_a: 1, mutual_attraction_score: -1 }); // Top matches for user_a
matchSchema.index({ user_b: 1, mutual_attraction_score: -1 }); // Top matches for user_b
matchSchema.index({ mutual_attraction_score: -1, prediction_confidence: -1 }); // Best overall matches
matchSchema.index({ status: 1, match_strength: 1 }); // Filter by status and strength
matchSchema.index({ expires_at: 1 }); // For cleanup of expired matches

// Static method to find match between two users
matchSchema.statics.findMatchBetweenUsers = async function (userA: string, userB: string) {
     const userAId = new Types.ObjectId(userA);
     const userBId = new Types.ObjectId(userB);

     // Check both directions since match could be stored either way
     return this.findOne({
          $or: [
               { user_a: userAId, user_b: userBId },
               { user_a: userBId, user_b: userAId },
          ],
     });
};

// Static method to get top matches for a user
matchSchema.statics.getTopMatchesForUser = async function (userId: string, limit = 20, minScore = 0.3) {
     const userObjectId = new Types.ObjectId(userId);

     return this.find({
          $or: [{ user_a: userObjectId }, { user_b: userObjectId }],
          mutual_attraction_score: { $gte: minScore },
          status: 'predicted',
          expires_at: { $gt: new Date() },
     })
          .sort({ mutual_attraction_score: -1, prediction_confidence: -1 })
          .limit(limit)
          .populate('user_a', 'firstName lastName images age location')
          .populate('user_b', 'firstName lastName images age location');
};

// Static method to update match score
matchSchema.statics.updateMatchScore = async function (userA: string, userB: string, scoreAtoB: number, scoreBtoA: number, factors: any) {
     const userAId = new Types.ObjectId(userA);
     const userBId = new Types.ObjectId(userB);
     const mutualScore = scoreAtoB * scoreBtoA;

     // Determine match strength based on mutual score
     let matchStrength: 'low' | 'medium' | 'high' | 'very_high';
     if (mutualScore >= 0.8) matchStrength = 'very_high';
     else if (mutualScore >= 0.6) matchStrength = 'high';
     else if (mutualScore >= 0.4) matchStrength = 'medium';
     else matchStrength = 'low';

     // Calculate prediction confidence based on factors
     const confidence = Math.min(factors.taste_similarity * 0.3 + factors.appeal_match * 0.3 + factors.neighbor_influence * 0.2 + factors.looks_influence * 0.2, 1);

     return this.findOneAndUpdate(
          {
               $or: [
                    { user_a: userAId, user_b: userBId },
                    { user_a: userBId, user_b: userAId },
               ],
          },
          {
               $set: {
                    user_a: userAId,
                    user_b: userBId,
                    user_a_to_b_score: scoreAtoB,
                    user_b_to_a_score: scoreBtoA,
                    mutual_attraction_score: mutualScore,
                    match_strength: matchStrength,
                    prediction_confidence: confidence,
                    factors: factors,
                    last_calculated: new Date(),
                    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
                    status: 'predicted',
               },
          },
          { new: true, upsert: true },
     );
};

// Static method to get expired matches
matchSchema.statics.getExpiredMatches = async function (daysOld = 30) {
     const cutoffDate = new Date();
     cutoffDate.setDate(cutoffDate.getDate() - daysOld);

     return this.find({
          $or: [{ expires_at: { $lt: new Date() } }, { last_calculated: { $lt: cutoffDate } }],
     });
};

// Static method to get matches by strength
matchSchema.statics.getMatchesByStrength = async function (strength: string, limit = 50) {
     return this.find({
          match_strength: strength,
          status: 'predicted',
          expires_at: { $gt: new Date() },
     })
          .sort({ mutual_attraction_score: -1 })
          .limit(limit)
          .populate('user_a', 'firstName lastName images')
          .populate('user_b', 'firstName lastName images');
};

// Static method to get mutual matches (both users liked each other)
matchSchema.statics.getMutualMatches = async function (userId: string) {
     const userObjectId = new Types.ObjectId(userId);

     return this.find({
          $or: [{ user_a: userObjectId }, { user_b: userObjectId }],
          status: 'mutual_like',
     })
          .populate('user_a', 'firstName lastName images age')
          .populate('user_b', 'firstName lastName images age')
          .sort({ updatedAt: -1 });
};

// Pre-save middleware to ensure user_a is always the smaller ObjectId (for consistency)
matchSchema.pre('save', function (next) {
     if (this.user_a.toString() > this.user_b.toString()) {
          // Swap users and scores
          const tempUser = this.user_a;
          const tempScore = this.user_a_to_b_score;

          this.user_a = this.user_b;
          this.user_b = tempUser;
          this.user_a_to_b_score = this.user_b_to_a_score;
          this.user_b_to_a_score = tempScore;
     }

     // Recalculate mutual attraction score
     this.mutual_attraction_score = this.user_a_to_b_score * this.user_b_to_a_score;

     next();
});

// Pre-save middleware to validate that users are different
matchSchema.pre('save', function (next) {
     if (this.user_a.equals(this.user_b)) {
          const error = new Error('Users cannot be matched with themselves');
          return next(error);
     }
     next();
});

export const Match = model<IMatchDocument, IMatchModel>('Match', matchSchema);
