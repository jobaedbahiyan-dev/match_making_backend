import express from 'express';
import { AIChatController } from './ai-chat.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';
import validateRequest from '../../middleware/validateRequest';
import { AIChatValidation } from './ai-chat.validation';

const router = express.Router();

router.get(
  '/matchmaking',
  auth(USER_ROLES.USER),
  AIChatController.getMatchmaking
);

// Also allow POST for sending preferences/message
router.post(
  '/matchmaking',
  auth(USER_ROLES.USER),
  AIChatController.getMatchmaking
);

// Handle user actions (pass/interest)
router.post(
  '/actions',
  auth(USER_ROLES.USER),
  AIChatController.handleAction
);




// Handle quick questions
router.post(
  '/quick-questions',
  auth(USER_ROLES.USER),
  AIChatController.handleQuickQuestions
);



// // Process user feedback on AI responses
// router.post(
//   '/sessions/:session_id/messages/:message_id/feedback',
//   auth(USER_ROLES.USER),
//   validateRequest(AIChatValidation.processFeedback),
//   AIChatController.processFeedback
// );

// // Get AI analysis of user's dating patterns
// router.get(
//   '/dating-analysis',
//   auth(USER_ROLES.USER),
//   validateRequest(AIChatValidation.getDatingAnalysis),
//   AIChatController.getDatingAnalysis
// );

export const AIChatRoutes = router;