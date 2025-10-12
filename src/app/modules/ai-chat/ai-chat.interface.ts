import { Types } from 'mongoose';

export interface IChatSession {
     _id?: Types.ObjectId;
     user_id: Types.ObjectId;
     session_type: 'photo_ranking' | 'dating_advice' | 'match_coaching' | 'general';
     status: 'active' | 'completed' | 'paused';
     context?: any;
     started_at: Date;
     ended_at?: Date;
     message_count: number;
     feedback?: {
          rating: number;
          comment?: string;
     };
}

// AI Chat Message interface
export interface IChatMessage {
     _id?: Types.ObjectId;
     session_id: Types.ObjectId;
     user_id: Types.ObjectId;
     message: string;
     message_type: 'user' | 'ai' | 'system';
     ai_response_type?: 'suggestion' | 'coaching' | 'analysis' | 'question';
     metadata?: any;
     timestamp: Date;
     feedback?: {
          type: 'helpful' | 'not_helpful' | 'inappropriate';
          rating?: number;
          comment?: string;
     };
}
