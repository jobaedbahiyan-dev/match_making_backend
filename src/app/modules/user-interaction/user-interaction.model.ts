import { model, Schema, Types } from 'mongoose';
import { IUserInteractionDocument, IUserInteractionModel } from './user-interaction.interface';

const userInteractionSchema = new Schema<IUserInteractionDocument, IUserInteractionModel>(
     {
          user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true,
          },
          target_user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true,
          },
          action: {
               type: String,
               enum: ['pass', 'discover', 'like', 'super_like'],
               required: true,
               index: true,
          },
          timestamp: {
               type: Date,
               default: Date.now,
               index: true,
          },
          match_score: {
               type: Number,
               min: 0,
               max: 1,
          },
          session_id: {
               type: String,
               index: true,
          },
     },
     {
          timestamps: true,
     },
);

// Compound indexes for efficient queries
userInteractionSchema.index({ user_id: 1, target_user_id: 1 }); // Check if interaction exists
userInteractionSchema.index({ user_id: 1, action: 1, timestamp: -1 }); // Get interactions by type
userInteractionSchema.index({ user_id: 1, timestamp: -1 }); // Get recent interactions

// Static method to get passed users
userInteractionSchema.statics.getPassedUsers = async function (userId: string): Promise<string[]> {
     const interactions = await this.find({
          user_id: new Types.ObjectId(userId),
          action: 'pass',
     }).select('target_user_id');

     return interactions.map((interaction) => interaction.target_user_id.toString());
};

// Static method to get discovered users
userInteractionSchema.statics.getDiscoveredUsers = async function (userId: string): Promise<string[]> {
     const interactions = await this.find({
          user_id: new Types.ObjectId(userId),
          action: { $in: ['discover', 'like', 'super_like'] },
     }).select('target_user_id');

     return interactions.map((interaction) => interaction.target_user_id.toString());
};

// Static method to check if user has interacted with target
userInteractionSchema.statics.hasUserInteracted = async function (userId: string, targetUserId: string): Promise<boolean> {
     const interaction = await this.findOne({
          user_id: new Types.ObjectId(userId),
          target_user_id: new Types.ObjectId(targetUserId),
     });

     return !!interaction;
};

// Static method to get interaction history
userInteractionSchema.statics.getInteractionHistory = async function (userId: string, limit = 50): Promise<IUserInteractionDocument[]> {
     return this.find({ user_id: new Types.ObjectId(userId) })
          .sort({ timestamp: -1 })
          .limit(limit)
          .populate('target_user_id', 'firstName lastName images age')
          .lean();
};

// Static method to record interaction
userInteractionSchema.statics.recordInteraction = async function (
     userId: string,
     targetUserId: string,
     action: 'pass' | 'discover' | 'like' | 'super_like',
     matchScore?: number,
): Promise<IUserInteractionDocument> {
     const interaction = new this({
          user_id: new Types.ObjectId(userId),
          target_user_id: new Types.ObjectId(targetUserId),
          action,
          match_score: matchScore,
          session_id: `${userId}_${Date.now()}`,
     });

     return interaction.save();
};

// Pre-save middleware to prevent self-interaction
userInteractionSchema.pre('save', function (next) {
     if (this.user_id.equals(this.target_user_id)) {
          const error = new Error('Users cannot interact with themselves');
          return next(error);
     }
     next();
});

export const UserInteraction = model<IUserInteractionDocument, IUserInteractionModel>('UserInteraction', userInteractionSchema);
