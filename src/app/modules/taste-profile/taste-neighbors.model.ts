import { model, Schema, Types, Document, Model } from 'mongoose';
import { ITasteNeighbor } from './taste-profile.interface';

interface ITasteNeighborDocument extends ITasteNeighbor, Document {}

interface ITasteNeighborModel extends Model<ITasteNeighborDocument> {
     findNeighborsByUserId(userId: string, limit?: number): Promise<ITasteNeighborDocument[]>;
     updateNeighbors(userId: string, neighbors: { neighbor_id: string; similarity_score: number }[]): Promise<void>;
     getStaleNeighbors(daysOld?: number): Promise<ITasteNeighborDocument[]>;
}

const tasteNeighborSchema = new Schema<ITasteNeighborDocument, ITasteNeighborModel>(
     {
          user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true,
          },
          neighbor_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
               index: true,
          },
          similarity_score: {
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
     },
     {
          timestamps: true,
     },
);

// Compound indexes for efficient queries
tasteNeighborSchema.index({ user_id: 1, similarity_score: -1 }); // Get top neighbors for a user
tasteNeighborSchema.index({ user_id: 1, neighbor_id: 1 }, { unique: true }); // Prevent duplicates
tasteNeighborSchema.index({ last_calculated: 1 }); // For finding stale neighbors

// Static method to find neighbors by user ID
tasteNeighborSchema.statics.findNeighborsByUserId = async function (userId: string, limit = 20) {
     return this.find({ user_id: new Types.ObjectId(userId) })
          .sort({ similarity_score: -1 })
          .limit(limit)
          .populate('neighbor_id', 'firstName lastName images');
};

// Static method to update neighbors for a user
tasteNeighborSchema.statics.updateNeighbors = async function (userId: string, neighbors: { neighbor_id: string; similarity_score: number }[]) {
     const userObjectId = new Types.ObjectId(userId);

     // Remove existing neighbors for this user
     await this.deleteMany({ user_id: userObjectId });

     // Insert new neighbors
     const neighborDocs = neighbors.map((neighbor) => ({
          user_id: userObjectId,
          neighbor_id: new Types.ObjectId(neighbor.neighbor_id),
          similarity_score: neighbor.similarity_score,
          last_calculated: new Date(),
     }));

     if (neighborDocs.length > 0) {
          await this.insertMany(neighborDocs);
     }
};

// Static method to get stale neighbors that need recalculation
tasteNeighborSchema.statics.getStaleNeighbors = async function (daysOld = 7) {
     const cutoffDate = new Date();
     cutoffDate.setDate(cutoffDate.getDate() - daysOld);

     return this.find({
          last_calculated: { $lt: cutoffDate },
     }).distinct('user_id');
};

export const TasteNeighbor = model<ITasteNeighborDocument, ITasteNeighborModel>('TasteNeighbor', tasteNeighborSchema);
