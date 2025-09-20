import { StatusCodes } from 'http-status-codes';
import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { AIChatService } from './ai-chat.service';
import { Types } from 'mongoose';

// Start a new chat session
const getMatchmaking = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.user as { id: string };
  const { message } = req.body; // Optional: user's preferences/message

  const result = await AIChatService.getMatchmaking(
    new Types.ObjectId(id),
    message
  );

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

  if (!action || !target_user_id) {
    return sendResponse(res, {
      statusCode: StatusCodes.BAD_REQUEST,
      success: false,
      message: 'Action and target_user_id are required',
      data: null,
    });
  }

  if (!['pass', 'interest'].includes(action)) {
    return sendResponse(res, {
      statusCode: StatusCodes.BAD_REQUEST,
      success: false,
      message: 'Action must be either "pass" or "interest"',
      data: null,
    });
  }

  const result = await AIChatService.handleAction(
    new Types.ObjectId(id),
    action,
    target_user_id
  );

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

  const result = await AIChatService.handleQuickQuestions(
    question,
    id
  );

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Quick question processed successfully',
    data: result,
  });
});

export const AIChatController = {
  getMatchmaking,
  handleAction,
  handleQuickQuestions,
};