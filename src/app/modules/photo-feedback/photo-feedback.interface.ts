import { Document, Model } from 'mongoose';
import { Types } from 'mongoose';

export interface IPhotoFeedback {
     viewer_id: Types.ObjectId; // The user who is rating
     candidate_id: Types.ObjectId; // The user being rated
     photo_id: string; // Which specific photo is being rated
     attractiveness: number; // 1 for Yes, 0 for No
     would_date: number; // 1 for Yes, 0 for No
     timestamp: Date;
     attention_check_flag?: boolean; // For quality control
}

export interface IPhotoFeedbackDocument extends IPhotoFeedback, Document {}

export interface IPhotoFeedbackModel extends Model<IPhotoFeedbackDocument> {
     // Static methods can be added here if needed
     getFeedbackByViewer(viewerId: string): Promise<IPhotoFeedbackDocument[]>;
     getFeedbackByCandidate(candidateId: string): Promise<IPhotoFeedbackDocument[]>;
     getAggregatedFeedback(candidateId: string): Promise<any>;
}

// For API responses
export interface IPhotoFeedbackResponse {
     success: boolean;
     message: string;
     data?: IPhotoFeedback | IPhotoFeedback[];
}

// For creating new feedback
export interface ICreatePhotoFeedback {
     candidate_id: string;
     photo_id: string;
     attractiveness: boolean;
     would_date: boolean;
}

// For batch feedback submission
export interface IBatchPhotoFeedback {
     feedbacks: ICreatePhotoFeedback[];
}
