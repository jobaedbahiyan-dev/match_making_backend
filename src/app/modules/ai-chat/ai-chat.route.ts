import express from 'express';
import { AIChatController } from './ai-chat.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';

const router = express.Router();

// Get current match suggestion - NEW ROUTE
router.get(
  '/current-match',
  auth(USER_ROLES.USER),
  AIChatController.getCurrentMatch
);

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

export const AIChatRoutes = router;