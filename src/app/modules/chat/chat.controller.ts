import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { ChatService } from './chat.service';

const createChat = catchAsync(async (req, res) => {
  const participant = (req as any).body.participant;
  const { userId }: any = (req as any).user;
  const participants = [userId, participant];
  const result = await ChatService.createChatIntoDB(participants);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chat created successfully',
    data: result,
  });
});

const markChatAsRead = catchAsync(async (req, res) => {
  const { id } = (req as any).params;
  const user: any = (req as any)?.user;

  const result = await ChatService.markChatAsRead(user.id, id);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chat marked as read',
    data: result,
  });
});

const getChats = catchAsync(async (req, res) => {
  const { userId }: any = (req as any).user;
  const result = await ChatService.getAllChatsFromDB(userId, (req as any).query);

  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chats retrieved successfully',
    data: {
      chats: result.data,
      // Include chat statistics in data instead of meta
      unreadChatsCount: result.unreadChatsCount,
      totalUnreadMessages: result.totalUnreadMessages,
    },
    meta: result.meta, // Standard pagination meta
  });
});

const deleteChat = catchAsync(async (req, res) => {
    const { userId }: any = (req as any).user;
  const { chatId } = (req as any).params;
  const result = await ChatService.softDeleteChatForUser(chatId, userId);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: 'Chat deleted successfully',
    data: result,
  });
});

// New controller: Mute/Unmute chat
const muteUnmuteChat = catchAsync(async (req, res) => {
    const { userId }: any = (req as any).user;
  const { chatId } = (req as any).params;
  const { action } = (req as any).body; // 'mute' or 'unmute'

  const result = await ChatService.muteUnmuteChat(userId, chatId, action);
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: `Chat ${action}d successfully`,
    data: result,
  });
});

// New controller: Block/Unblock user
const blockUnblockUser = catchAsync(async (req, res) => {
    const { userId }: any = (req as any).user;
  const { chatId, targetUserId } = (req as any).params;
  const { action } = (req as any).body; // 'block' or 'unblock'

  const result = await ChatService.blockUnblockUser(
    userId,
    targetUserId,
    chatId,
    action,
  );
  sendResponse(res, {
    statusCode: StatusCodes.OK,
    success: true,
    message: `User ${action}ed successfully`,
    data: result,
  });
});

export const ChatController = {
  createChat,
  getChats,
  markChatAsRead,
  deleteChat,
  muteUnmuteChat,
  blockUnblockUser,
};
