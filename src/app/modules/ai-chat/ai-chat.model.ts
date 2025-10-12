import { Schema, model } from 'mongoose';

// Simple Chat Session Schema
const ChatSessionSchema = new Schema(
     {
          user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
          },
          current_match_user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               default: null,
               required: false,
          },
          shown_users: [
               {
                    type: Schema.Types.ObjectId,
                    ref: 'User',
               },
          ],
          user_preferences: {
               type: String, // User's text input about what they're looking for
               default: '',
          },
          status: {
               type: String,
               enum: ['active', 'paused', 'completed'],
               default: 'active',
          },
     },
     {
          timestamps: true,
     },
);

// Match Action Schema - to track user's pass/interest actions
const MatchActionSchema = new Schema(
     {
          user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
          },
          target_user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
          },
          action: {
               type: String,
               enum: ['interest', 'pass'],
               required: true,
          },
          session_id: {
               type: Schema.Types.ObjectId,
               ref: 'ChatSession',
          },
     },
     {
          timestamps: true,
     },
);

// Simple Chat Message Schema
const ChatMessageSchema = new Schema(
     {
          session_id: {
               type: Schema.Types.ObjectId,
               ref: 'ChatSession',
               required: true,
          },
          user_id: {
               type: Schema.Types.ObjectId,
               ref: 'User',
               required: true,
          },
          message: {
               type: String,
               required: true,
          },
          message_type: {
               type: String,
               enum: ['user', 'ai'],
               required: true,
          },
          match_data: {
               user_id: { type: Schema.Types.ObjectId, ref: 'User' },
               user_firstName: String,
               user_lastName: String,
               user_gender: String,
               user_image: { type: [String], default: [] },
               user_age: Number,
               match_score: Number,
               common_interests: [String],
               distance: Number,
          },
     },
     {
          timestamps: true,
     },
);

// Indexes for better performance
ChatSessionSchema.index({ user_id: 1, status: 1 });
MatchActionSchema.index({ user_id: 1, target_user_id: 1 }, { unique: true });
MatchActionSchema.index({ user_id: 1, action: 1 });
ChatMessageSchema.index({ session_id: 1, createdAt: -1 });

export const ChatSession = model('ChatSession', ChatSessionSchema);
export const MatchAction = model('MatchAction', MatchActionSchema);
export const ChatMessage = model('ChatMessage', ChatMessageSchema);
