import { model, Schema, Types } from 'mongoose';
import { ITasteProfile, ITasteProfileDocument, ITasteProfileModel, VECTOR_DIMENSIONS, ISimilarProfile } from './taste-profile.interface';

const tasteProfileSchema = new Schema<ITasteProfileDocument, ITasteProfileModel>(
     {
          user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               unique: true, // Each user has only one taste profile
               index: true,
          },
          taste_vector: {
               type: [Number],
               required: true,
               default: () => new Array(VECTOR_DIMENSIONS).fill(0),
               validate: {
                    validator: function (v: number[]) {
                         return v.length === VECTOR_DIMENSIONS;
                    },
                    message: `Taste vector must have exactly ${VECTOR_DIMENSIONS} dimensions`,
               },
          },
          appeal_vector: {
               type: [Number],
               required: true,
               default: () => new Array(VECTOR_DIMENSIONS).fill(0),
               validate: {
                    validator: function (v: number[]) {
                         return v.length === VECTOR_DIMENSIONS;
                    },
                    message: `Appeal vector must have exactly ${VECTOR_DIMENSIONS} dimensions`,
               },
          },
          total_ratings_given: {
               type: Number,
               default: 0,
               min: 0,
               index: true,
          },
          total_ratings_received: {
               type: Number,
               default: 0,
               min: 0,
               index: true,
          },
          last_updated: {
               type: Date,
               default: Date.now,
               index: true,
          },
          version: {
               type: Number,
               default: 1,
               min: 1,
          },
          confidence_score: {
               type: Number,
               default: 0,
               min: 0,
               max: 1,
               index: true,
          },
          cold_start_completed: {
               type: Boolean,
               default: false,
               index: true,
          },
     },
     {
          timestamps: true,
     },
);

// Compound indexes for efficient queries
tasteProfileSchema.index({ cold_start_completed: 1, confidence_score: -1 });
tasteProfileSchema.index({ last_updated: -1, confidence_score: -1 });

// Static method to find profile by user ID
tasteProfileSchema.statics.findByUserId = async function (userId: string) {
     return this.findOne({ user_id: new Types.ObjectId(userId) });
};

// Static method to update taste vector
tasteProfileSchema.statics.updateTasteVector = async function (userId: string, vector: number[]) {
     return this.findOneAndUpdate(
          { user_id: new Types.ObjectId(userId) },
          {
               $set: {
                    taste_vector: vector,
                    last_updated: new Date(),
               },
               $inc: { version: 1 },
          },
          { new: true, upsert: true },
     );
};

// Static method to update appeal vector
tasteProfileSchema.statics.updateAppealVector = async function (userId: string, vector: number[]) {
     return this.findOneAndUpdate(
          { user_id: new Types.ObjectId(userId) },
          {
               $set: {
                    appeal_vector: vector,
                    last_updated: new Date(),
               },
               $inc: { version: 1 },
          },
          { new: true, upsert: true },
     );
};

// Static method to find similar taste profiles using cosine similarity
tasteProfileSchema.statics.findSimilarTasteProfiles = async function (userId: string, limit = 10): Promise<ISimilarProfile[]> {
     const userProfile = await this.findByUserId(userId);
     if (!userProfile) {
          throw new Error('User profile not found');
     }

     // Use MongoDB aggregation to calculate cosine similarity
     const pipeline = [
          {
               $match: {
                    user_id: { $ne: new Types.ObjectId(userId) },
                    cold_start_completed: true,
                    confidence_score: { $gte: 0.3 }, // Minimum confidence threshold
               },
          },
          {
               $addFields: {
                    // Calculate dot product
                    dot_product: {
                         $reduce: {
                              input: { $range: [0, VECTOR_DIMENSIONS] },
                              initialValue: 0,
                              in: {
                                   $add: [
                                        '$$value',
                                        {
                                             $multiply: [{ $arrayElemAt: ['$taste_vector', '$$this'] }, { $arrayElemAt: [userProfile.taste_vector, '$$this'] }],
                                        },
                                   ],
                              },
                         },
                    },
                    // Calculate magnitude of current vector
                    magnitude_current: {
                         $sqrt: {
                              $reduce: {
                                   input: '$taste_vector',
                                   initialValue: 0,
                                   in: { $add: ['$$value', { $multiply: ['$$this', '$$this'] }] },
                              },
                         },
                    },
                    // User vector magnitude (constant)
                    magnitude_user: {
                         $literal: Math.sqrt(userProfile.taste_vector.reduce((sum, val) => sum + val * val, 0)),
                    },
               },
          },
          {
               $addFields: {
                    similarity_score: {
                         $cond: {
                              if: { $and: [{ $gt: ['$magnitude_current', 0] }, { $gt: ['$magnitude_user', 0] }] },
                              then: {
                                   $divide: ['$dot_product', { $multiply: ['$magnitude_current', '$magnitude_user'] }],
                              },
                              else: 0,
                         },
                    },
               },
          },
          {
               $match: {
                    similarity_score: { $gt: 0.1 }, // Minimum similarity threshold
               },
          },
          {
               $sort: { similarity_score: -1 as 1 | -1 },
          },
          {
               $limit: limit,
          },
          {
               $project: {
                    user_id: 1,
                    similarity_score: 1,
                    taste_vector: 1,
               },
          },
     ];

     return this.aggregate(pipeline) as Promise<ISimilarProfile[]>;
};

// Static method to get users who haven't completed cold start
tasteProfileSchema.statics.getColdStartUsers = async function () {
     return this.find({
          cold_start_completed: false,
          total_ratings_given: { $lt: 20 },
     }).populate('user_id', 'firstName lastName email');
};

// Static method to get active profiles with minimum confidence
tasteProfileSchema.statics.getActiveProfiles = async function (minConfidence = 0.3) {
     return this.find({
          cold_start_completed: true,
          confidence_score: { $gte: minConfidence },
     }).populate('user_id', 'firstName lastName');
};

// Pre-save middleware to update confidence score
tasteProfileSchema.pre('save', function (next) {
     // Calculate confidence based on ratings given and received
     const ratingsWeight = Math.min(this.total_ratings_given / 50, 1); // Max weight at 50 ratings
     const receivedWeight = Math.min(this.total_ratings_received / 20, 1); // Max weight at 20 received

     // Calculate vector magnitude (non-zero vectors are more confident)
     const tasteVectorMagnitude = Math.sqrt(this.taste_vector.reduce((sum, val) => sum + val * val, 0));
     const appealVectorMagnitude = Math.sqrt(this.appeal_vector.reduce((sum, val) => sum + val * val, 0));
     const vectorWeight = Math.min((tasteVectorMagnitude + appealVectorMagnitude) / 10, 1);

     this.confidence_score = ratingsWeight * 0.4 + receivedWeight * 0.3 + vectorWeight * 0.3;

     // Update cold start status
     if (this.total_ratings_given >= 20 && !this.cold_start_completed) {
          this.cold_start_completed = true;
     }

     next();
});

export const TasteProfile = model<ITasteProfileDocument, ITasteProfileModel>('TasteProfile', tasteProfileSchema);
