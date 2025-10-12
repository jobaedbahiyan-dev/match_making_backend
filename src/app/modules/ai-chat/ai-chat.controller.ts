import { StatusCodes } from 'http-status-codes';
import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { AIChatService } from './ai-chat.service';
import { Types } from 'mongoose';

// Get current match suggestion - NEW API
const getCurrentMatch = catchAsync(async (req: Request, res: Response) => {
     const { id } = req.user as { id: string };

     const result = await AIChatService.getCurrentMatch(new Types.ObjectId(id));

     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Current match retrieved successfully',
          data: result,
     });
});

// Start a new chat session
const getMatchmaking = catchAsync(async (req: Request, res: Response) => {
     const { id } = req.user as { id: string };
     const { message } = req.body; // Optional: user's preferences/message

     const result = await AIChatService.sendUserMessage(new Types.ObjectId(id), message);

     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Matchmaking data retrieved successfully',
          data: result,
     });
});
// Start a new chat session
const getHistory = catchAsync(async (req: Request, res: Response) => {
     const { id } = req.user as { id: string };
     const { message } = req.body; // Optional: user's preferences/message

     const result = await AIChatService.getChatHistory(new Types.ObjectId(id), message);

     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Matchmaking data retrieved successfully',
          data: result,
     });
});

// Handle pass or interest action
const handleAction = catchAsync(async (req: Request, res: Response) => {
     const { id } = req.user as { id: string };
     const { action, target_user_id } = req.body; // 'pass' | 'interest' and target user ID

     if (!['pass', 'interest'].includes(action)) {
          return sendResponse(res, {
               statusCode: StatusCodes.BAD_REQUEST,
               success: false,
               message: 'Action must be either "pass" or "interest"',
               data: null,
          });
     }

     const result = await AIChatService.handleAction(new Types.ObjectId(id), action, target_user_id);

     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: `${action} action processed successfully`,
          data: result,
     });
});

// Handle quick questions
const handleQuickQuestions = catchAsync(async (req: Request, res: Response) => {
     const { id } = req.user as { id: string };
     const { question } = req.body; // Optional: user's preferences/message

     const result = await AIChatService.handleQuickQuestions(question, id);

     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Quick question processed successfully',
          data: result,
     });
});

// Get user interest
const getInterest = catchAsync(async (req: Request, res: Response) => {
     const { targetUserId } = req.params;
     const { id } = req.user as { id: string };
     const result = await AIChatService.getInterest(new Types.ObjectId(targetUserId), new Types.ObjectId(id));

     sendResponse(res, {
          statusCode: StatusCodes.OK,
          success: true,
          message: 'Interest retrieved successfully',
          data: result,
     });
});

export const AIChatController = {
     getCurrentMatch, // New controller method
     getMatchmaking,
     handleAction,
     handleQuickQuestions,
     getHistory,
     getInterest,
};
