import { model, Schema, Types } from 'mongoose';
import { IPhotoFeedback, IPhotoFeedbackDocument, IPhotoFeedbackModel } from './photo-feedback.interface';

const photoFeedbackSchema = new Schema<IPhotoFeedbackDocument, IPhotoFeedbackModel>(
     {
          viewer_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true, // For efficient queries by viewer
          },
          candidate_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true, // For efficient queries by candidate
          },
          photo_id: {
               type: String,
               required: true,
               index: true, // For efficient queries by photo
          },
          attractiveness: {
               type: Number,
               required: true,
               enum: [0, 1], // 0 = No, 1 = Yes
               validate: {
                    validator: function (v: number) {
                         return v === 0 || v === 1;
                    },
                    message: 'Attractiveness must be 0 (No) or 1 (Yes)',
               },
          },
          would_date: {
               type: Number,
               required: true,
               enum: [0, 1], // 0 = No, 1 = Yes
               validate: {
                    validator: function (v: number) {
                         return v === 0 || v === 1;
                    },
                    message: 'Would date must be 0 (No) or 1 (Yes)',
               },
          },
          timestamp: {
               type: Date,
               default: Date.now,
               index: true, // For time-based queries
          },
          attention_check_flag: {
               type: Boolean,
               default: false,
          },
     },
     {
          timestamps: true, // Adds createdAt and updatedAt
     },
);

// Compound indexes for efficient queries
photoFeedbackSchema.index({ viewer_id: 1, candidate_id: 1 }); // Prevent duplicate ratings
photoFeedbackSchema.index({ candidate_id: 1, timestamp: -1 }); // For candidate analytics
photoFeedbackSchema.index({ viewer_id: 1, timestamp: -1 }); // For viewer history

// Ensure a viewer can only rate a specific photo once
photoFeedbackSchema.index({ viewer_id: 1, candidate_id: 1, photo_id: 1 }, { unique: true });

// Static method to get feedback by viewer
photoFeedbackSchema.statics.getFeedbackByViewer = async function (viewerId: string) {
     return this.find({ viewer_id: new Types.ObjectId(viewerId) })
          .populate('candidate_id', 'firstName lastName images')
          .sort({ timestamp: -1 });
};

// Static method to get feedback by candidate
photoFeedbackSchema.statics.getFeedbackByCandidate = async function (candidateId: string) {
     return this.find({ candidate_id: new Types.ObjectId(candidateId) })
          .populate('viewer_id', 'firstName lastName')
          .sort({ timestamp: -1 });
};

// Static method to get aggregated feedback for a candidate
photoFeedbackSchema.statics.getAggregatedFeedback = async function (candidateId: string) {
     return this.aggregate([
          {
               $match: { candidate_id: new Types.ObjectId(candidateId) },
          },
          {
               $group: {
                    _id: '$photo_id',
                    total_ratings: { $sum: 1 },
                    attractiveness_score: { $avg: '$attractiveness' },
                    would_date_score: { $avg: '$would_date' },
                    attractiveness_yes: { $sum: '$attractiveness' },
                    would_date_yes: { $sum: '$would_date' },
                    latest_rating: { $max: '$timestamp' },
               },
          },
          {
               $sort: { total_ratings: -1 },
          },
     ]);
};

// Pre-save middleware for validation
photoFeedbackSchema.pre('save', function (next) {
     // Ensure viewer is not rating themselves
     if (this.viewer_id.equals(this.candidate_id)) {
          const error = new Error('Users cannot rate themselves');
          return next(error);
     }
     next();
});

// Query middleware to exclude attention check failures if needed
photoFeedbackSchema.pre(['find', 'findOne'], function () {
     // Uncomment if you want to exclude attention check failures by default
     // this.where({ attention_check_flag: { $ne: true } });
});

export const PhotoFeedback = model<IPhotoFeedbackDocument, IPhotoFeedbackModel>('PhotoFeedback', photoFeedbackSchema);
