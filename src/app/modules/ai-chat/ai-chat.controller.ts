import { StatusCodes } from 'http-status-codes';
import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { AIChatService } from './ai-chat.service';
import { IUser } from '../user/user.interface';
import { Types } from 'mongoose';

// Start a new chat session
const startChatSession = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { context } = req.body;

  const result = await AIChatService.startChatSession(new Types.ObjectId(id), context);

  sendResponse(res, {
    statusCode: StatusCodes.CREATED,
    success: true,
    message: 'Chat session started successfully',
    data: result,
  });
});

// Send a message in chat
const sendMessage = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { session_id } = req.params;
  const { message, message_type } = req.body;

  const result = await AIChatService.sendMessage(
    new Types.ObjectId(id),
    session_id,
    message,
    message_type
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Message sent successfully',
    data: result,
  });
});

// Handle user actions (Interest/Pass/More Info buttons)
const handleUserAction = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { session_id } = req.params;
  const { action, target_user_id } = req.body;

  const result = await AIChatService.handleUserAction(
    new Types.ObjectId(id),
    session_id,
    action, // 'interest' | 'pass' | 'more_info'
    target_user_id
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: `Action "${action}" processed successfully`,
    data: result,
  });
});

// Get chat history
const getChatHistory = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { session_id } = req.params;
  const { page = 1, limit = 50 } = req.query;

  const result = await AIChatService.getChatHistory(
    new Types.ObjectId(id),
    session_id,
    Number(page),
    Number(limit)
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chat history retrieved successfully',
    data: result,
  });
});

// Get user's chat sessions
const getChatSessions = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { page = 1, limit = 20, status } = req.query;

  const result = await AIChatService.getChatSessions(
    new Types.ObjectId(id),
    Number(page),
    Number(limit),
    status as string
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chat sessions retrieved successfully',
    data: result,
  });
});

// End a chat session
const endChatSession = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { session_id } = req.params;
  const { feedback } = req.body;

  const result = await AIChatService.endChatSession(
    new Types.ObjectId(id),
    session_id,
    feedback
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chat session ended successfully',
    data: result,
  });
});

// Get AI suggestions for photo ranking
const getPhotoRankingSuggestions = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { session_id } = req.params;
  const { current_photo_id, rating_history } = req.body;

  const result = await AIChatService.getPhotoRankingSuggestions(
    new Types.ObjectId(id),
    session_id,
    current_photo_id,
    rating_history
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Photo ranking suggestions retrieved successfully',
    data: result,
  });
});

// Get personalized conversation starters
const getConversationStarters = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { context } = req.query;

  const result = await AIChatService.getConversationStarters(
    new Types.ObjectId(id),
    context as string
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Conversation starters retrieved successfully',
    data: result,
  });
});

// Get AI coaching tips
const getCoachingTips = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { category, user_stats } = req.body;

  const result = await AIChatService.getCoachingTips(
    new Types.ObjectId(id),
    category,
    user_stats
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Coaching tips retrieved successfully',
    data: result,
  });
});

// Process user feedback on AI responses
const processFeedback = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { session_id, message_id } = req.params;
  const { feedback_type, rating, comment } = req.body;

  const result = await AIChatService.processFeedback(
    new Types.ObjectId(id),
    session_id,
    message_id,
    feedback_type,
    rating,
    comment
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Feedback processed successfully',
    data: result,
  });
});

// Get AI analysis of user's dating patterns
const getDatingAnalysis = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { analysis_type } = req.query;

  const result = await AIChatService.getDatingAnalysis(
    new Types.ObjectId(id),
    analysis_type as string
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Dating analysis retrieved successfully',
    data: result,
  });
});

export const AIChatController = {
  startChatSession,
  sendMessage,
  handleUserAction, // New controller for handling user actions
  getChatHistory,
  getChatSessions,
  endChatSession,
  getPhotoRankingSuggestions,
  getConversationStarters,
  getCoachingTips,
  processFeedback,
  getDatingAnalysis,
};