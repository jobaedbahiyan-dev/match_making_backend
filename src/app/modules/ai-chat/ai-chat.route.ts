import express from 'express';
import { AIChatController } from './ai-chat.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';
import validateRequest from '../../middleware/validateRequest';
import { AIChatValidation } from './ai-chat.validation';

const router = express.Router();

// Start a new chat session (defaults to matchmaking)
router.post(
  '/sessions',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.startChatSession),
  AIChatController.startChatSession
);

// Send a message in chat
router.post(
  '/sessions/:session_id/messages',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.sendMessage),
  AIChatController.sendMessage
);

// Handle user actions (Interest/Pass/More Info buttons) - NEW ENDPOINT
router.post(
  '/sessions/:session_id/actions',
  auth(USER_ROLES.USER),
  AIChatController.handleUserAction
);

// Get chat history
router.get(
  '/sessions/:session_id/messages',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.getChatHistory),
  AIChatController.getChatHistory
);

// Get user's chat sessions
router.get(
  '/sessions',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.getChatSessions),
  AIChatController.getChatSessions
);

// End a chat session
router.patch(
  '/sessions/:session_id/end',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.endChatSession),
  AIChatController.endChatSession
);

// Get AI suggestions for photo ranking
router.post(
  '/sessions/:session_id/photo-ranking-suggestions',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.getPhotoRankingSuggestions),
  AIChatController.getPhotoRankingSuggestions
);

// Get personalized conversation starters
router.get(
  '/conversation-starters',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.getConversationStarters),
  AIChatController.getConversationStarters
);

// Get AI coaching tips
router.post(
  '/coaching-tips',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.getCoachingTips),
  AIChatController.getCoachingTips
);

// Process user feedback on AI responses
router.post(
  '/sessions/:session_id/messages/:message_id/feedback',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.processFeedback),
  AIChatController.processFeedback
);

// Get AI analysis of user's dating patterns
router.get(
  '/dating-analysis',
  auth(USER_ROLES.USER),
  validateRequest(AIChatValidation.getDatingAnalysis),
  AIChatController.getDatingAnalysis
);

export const AIChatRoutes = router;