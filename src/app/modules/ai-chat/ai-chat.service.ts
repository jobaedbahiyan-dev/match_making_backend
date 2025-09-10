import { Types } from 'mongoose';
import { User } from '../user/user.model';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { Match } from '../match/match.model';
import AppError from '../../../errors/AppError';
import { StatusCodes } from 'http-status-codes';
import { IChatMessage, IChatSession } from './ai-chat.interface';
import { MatchmakingService } from '../match/MatchmakingService';


// AI Chat Session interface - Mock storage (in production, use MongoDB)
const chatSessions: IChatSession[] = [];
const chatMessages: IChatMessage[] = [];

// Start a new chat session
const startChatSession = async (
  userId: Types.ObjectId,
  context?: any
): Promise<IChatSession> => {
    console.log('Starting chat session for user:', userId);
  const user = await User.findById(userId);
    console.log('User found:', user ? 'Yes' : 'No');
  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
  }

  // Determine session type - default to matchmaking if not specified
  let sessionType: IChatSession['session_type'] = 'general';
  if (context?.type) {
    sessionType = context.type;
  } else {
    sessionType = 'match_coaching'; // Default to matchmaking
  }

  const newSession: IChatSession = {
    _id: new Types.ObjectId(),
    user_id: userId,
    session_type: sessionType,
    status: 'active',
    context: {
      ...context,
      shownUsers: [], // Track users shown in this session
      currentMatch: null,
      userKeywords: []
    },
    started_at: new Date(),
    message_count: 0,
  };

  chatSessions.push(newSession);

  // Send welcome message and first match
  if (sessionType === 'match_coaching') {
    const matchmakingResponse = await MatchmakingService.generateMatchmakingResponse(
      userId, 
      '', 
      newSession.context
    );

    await sendMessage(userId, newSession._id!.toString(), matchmakingResponse.message, 'ai');
    
    // Store current match in session context
    if (matchmakingResponse.matches.length > 0) {
      newSession.context.currentMatch = matchmakingResponse.matches[0];
      newSession.context.shownUsers.push(matchmakingResponse.matches[0].user._id);
    }
  } else {
    const welcomeMessage = getWelcomeMessage(sessionType, `${user.firstName} ${user.lastName}`);
    await sendMessage(userId, newSession._id!.toString(), welcomeMessage, 'ai');
  }
 
  console.log('New session created:', newSession);
  return newSession;
};

// Send a message in chat
const sendMessage = async (
  userId: Types.ObjectId,
  sessionId: string,
  message: string,
  messageType: 'user' | 'ai' | 'system' = 'user'
): Promise<IChatMessage> => {
  const session = chatSessions.find(s => s._id?.toString() === sessionId && s.user_id.toString() === userId.toString());
  if (!session) {
    throw new AppError(StatusCodes.NOT_FOUND, 'Chat session not found');
  }

  if (session.status !== 'active') {
    throw new AppError(StatusCodes.BAD_REQUEST, 'Chat session is not active');
  }

  const newMessage: IChatMessage = {
    _id: new Types.ObjectId(),
    session_id: new Types.ObjectId(sessionId),
    user_id: userId,
    message,
    message_type: messageType,
    timestamp: new Date(),
  };

  chatMessages.push(newMessage);
  session.message_count++;

  // If user message, generate AI response
  if (messageType === 'user') {
    const aiResponse = await generateAIResponse(userId, session, message);
    const aiMessage: IChatMessage = {
      _id: new Types.ObjectId(),
      session_id: new Types.ObjectId(sessionId),
      user_id: userId,
      message: aiResponse.message,
      message_type: 'ai',
      ai_response_type: aiResponse.type,
      metadata: aiResponse.metadata,
      timestamp: new Date(),
    };
    chatMessages.push(aiMessage);
    session.message_count++;

    // Update session context based on response
    if (aiResponse.metadata?.currentMatch) {
      session.context.currentMatch = aiResponse.metadata.currentMatch;
      if (aiResponse.metadata.newUserShown) {
        session.context.shownUsers.push(aiResponse.metadata.currentMatch.user._id);
      }
    }
  }

  return newMessage;
};

// Handle user actions (Interest/Pass buttons)
const handleUserAction = async (
  userId: Types.ObjectId,
  sessionId: string,
  action: 'interest' | 'pass' | 'more_info',
  targetUserId?: string
): Promise<IChatMessage> => {
  const session = chatSessions.find(s => s._id?.toString() === sessionId && s.user_id.toString() === userId.toString());
  if (!session) {
    throw new AppError(StatusCodes.NOT_FOUND, 'Chat session not found');
  }

  let responseMessage = '';
  let newCurrentMatch = null;

  if (action === 'more_info' && session.context.currentMatch) {
    const match = session.context.currentMatch;
    const user = match.user;
    
    responseMessage = `**More about ${user.firstName}:**

**Age:** ${user.age}
**Education:** ${user.eduJob?.educationLevel || 'Not specified'}
**Job:** ${user.eduJob?.jobTitle || 'Not specified'}
**Religion:** ${user.religion || 'Not specified'}

**Interests:**
${user.interests?.hobbies?.slice(0, 5).join(', ') || 'Not specified'}

**About them:**
${user.aboutMe || 'No bio available'}

**Lifestyle:**
• Weekends: ${user.lifestyle?.weekends || 'Not specified'}
• Fitness: ${user.habits?.workout || 'Not specified'}
• Traveling: ${user.lifestyle?.traveling || 'Not specified'}

Are you interested in connecting with ${user.firstName}?`;

  } else if ((action === 'interest' || action === 'pass') && targetUserId) {
    const actionResult = await MatchmakingService.handleUserAction(
      userId,
      action,
      targetUserId,
      sessionId
    );

    responseMessage = actionResult.message;
    
    if (actionResult.nextMatch) {
      newCurrentMatch = actionResult.nextMatch;
      
      // Add detailed match info
      const nextUser = actionResult.nextMatch.user;
      responseMessage += `

**${nextUser.firstName}, ${nextUser.age}**
${actionResult.nextMatch.locationDistance ? `📍 ${actionResult.nextMatch.locationDistance.toFixed(1)}km away` : ''}

**Match Score:** ${actionResult.nextMatch.matchPercentage}%

**Why this could work:**
${actionResult.nextMatch.matchReasons.slice(0, 3).map(reason => `• ${reason}`).join('\n')}

${actionResult.nextMatch.commonInterests.length > 0 ? 
  `**Common interests:** ${actionResult.nextMatch.commonInterests.slice(0, 3).join(', ')}` : ''}

What do you think?`;
    }
  }

  // Create AI message with the response
  const aiMessage: IChatMessage = {
    _id: new Types.ObjectId(),
    session_id: new Types.ObjectId(sessionId),
    user_id: userId,
    message: responseMessage,
    message_type: 'ai',
    ai_response_type: 'suggestion',
    metadata: {
      action,
      currentMatch: newCurrentMatch,
      targetUserId,
      suggestedActions: newCurrentMatch ? ['Show Interest', 'Pass', 'More Info'] : []
    },
    timestamp: new Date(),
  };

  chatMessages.push(aiMessage);
  session.message_count++;

  // Update session context
  if (newCurrentMatch) {
    session.context.currentMatch = newCurrentMatch;
    session.context.shownUsers.push(newCurrentMatch.user._id);
  }

  return aiMessage;
};

// Get chat history
const getChatHistory = async (
  userId: Types.ObjectId,
  sessionId: string,
  page: number = 1,
  limit: number = 50
): Promise<{ messages: IChatMessage[]; total: number; page: number; totalPages: number }> => {
  const session = chatSessions.find(s => s._id?.toString() === sessionId && s.user_id.toString() === userId.toString());
  if (!session) {
    throw new AppError(StatusCodes.NOT_FOUND, 'Chat session not found');
  }

  const sessionMessages = chatMessages
    .filter(m => m.session_id.toString() === sessionId)
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  const total = sessionMessages.length;
  const totalPages = Math.ceil(total / limit);
  const startIndex = (page - 1) * limit;
  const messages = sessionMessages.slice(startIndex, startIndex + limit);

  return {
    messages,
    total,
    page,
    totalPages,
  };
};

// Get user's chat sessions
const getChatSessions = async (
  userId: Types.ObjectId,
  page: number = 1,
  limit: number = 20,
  status?: string
): Promise<{ sessions: IChatSession[]; total: number; page: number; totalPages: number }> => {
  let userSessions = chatSessions.filter(s => s.user_id.toString() === userId.toString());

  if (status) {
    userSessions = userSessions.filter(s => s.status === status);
  }

  userSessions.sort((a, b) => b.started_at.getTime() - a.started_at.getTime());

  const total = userSessions.length;
  const totalPages = Math.ceil(total / limit);
  const startIndex = (page - 1) * limit;
  const sessions = userSessions.slice(startIndex, startIndex + limit);

  return {
    sessions,
    total,
    page,
    totalPages,
  };
};

// End a chat session
const endChatSession = async (
  userId: Types.ObjectId,
  sessionId: string,
  feedback?: { rating: number; comment?: string }
): Promise<IChatSession> => {
  const session = chatSessions.find(s => s._id?.toString() === sessionId && s.user_id.toString() === userId.toString());
  if (!session) {
    throw new AppError(StatusCodes.NOT_FOUND, 'Chat session not found');
  }

  session.status = 'completed';
  session.ended_at = new Date();
  if (feedback) {
    session.feedback = feedback;
  }

  return session;
};

// Helper function to get welcome message based on session type
const getWelcomeMessage = (sessionType: IChatSession['session_type'], userName: string): string => {
  switch (sessionType) {
    case 'photo_ranking':
      return `Hi ${userName}! I'm here to help you with photo ranking. I can provide tips on rating photos, explain how your ratings improve matches, and guide you through building your taste profile. What would you like to know?`;
    case 'dating_advice':
      return `Hello ${userName}! I'm your dating coach. I can help with profile optimization, conversation starters, and dating strategies. What aspect of dating would you like to work on?`;
    case 'match_coaching':
      return `Hi ${userName}! I'm your AI matchmaker. Let me find the perfect matches for you based on your preferences and compatibility. Starting your matchmaking journey now...`;
    default:
      return `Hello ${userName}! I'm your AI dating assistant. I can help with photo ranking, dating advice, match coaching, and more. What would you like to talk about?`;
  }
};

// Helper function to generate AI responses
const generateAIResponse = async (
  userId: Types.ObjectId,
  session: IChatSession,
  userMessage: string
): Promise<{ message: string; type: 'suggestion' | 'coaching' | 'analysis' | 'question'; metadata?: any }> => {
  const lowerMessage = userMessage.toLowerCase();

  // Handle matchmaking session
  if (session.session_type === 'match_coaching') {
    // Extract keywords from user input
    const keywords = MatchmakingService.extractKeywords(userMessage);
    session.context.userKeywords = [...(session.context.userKeywords || []), ...keywords];

    // Get matchmaking response
    const matchmakingResponse = await MatchmakingService.generateMatchmakingResponse(
      userId,
      userMessage,
      session.context
    );

    let currentMatch = null;
    let newUserShown = false;

    if (matchmakingResponse.matches.length > 0) {
      currentMatch = matchmakingResponse.matches[0];
      // Check if this is a new user
      if (!session.context.shownUsers.includes(currentMatch.user._id)) {
        newUserShown = true;
      }
    }

    return {
      message: matchmakingResponse.message,
      type: 'suggestion',
      metadata: {
        matches: matchmakingResponse.matches,
        suggestedActions: matchmakingResponse.hasMatches ? 
          ['Show Interest', 'Pass', 'More Info'] : 
          ['Find matches nearby', 'Tell me your preferences'],
        currentMatch,
        newUserShown,
        hasMatches: matchmakingResponse.hasMatches
      }
    };
  }

  // Photo ranking related responses
  if (lowerMessage.includes('photo') || lowerMessage.includes('rating') || lowerMessage.includes('rank')) {
    if (lowerMessage.includes('how') || lowerMessage.includes('help')) {
      return {
        message: 'When rating photos, focus on overall attractiveness and whether you\'d be interested in dating this person. Be honest - your ratings help the algorithm learn your preferences and find better matches for you. The more photos you rate, the better your matches become!',
        type: 'coaching',
      };
    } else if (lowerMessage.includes('why') || lowerMessage.includes('important')) {
      return {
        message: 'Photo rating is crucial because it builds your taste profile! Every rating teaches our algorithm about your preferences. This helps us predict who you\'ll find attractive and who might find you attractive too. It\'s like training a personal matchmaker who gets to know your type better with each rating.',
        type: 'analysis',
      };
    }
  }

  // Match related responses
  if (lowerMessage.includes('match') || lowerMessage.includes('compatible')) {
    return {
      message: 'Matches are created using our advanced algorithm that considers your rating patterns, taste profile, and mutual attraction predictions. The more data we have about your preferences, the better we can predict compatibility. Would you like me to analyze your current matching patterns?',
      type: 'analysis',
    };
  }

  // Profile related responses
  if (lowerMessage.includes('profile') || lowerMessage.includes('photo') && lowerMessage.includes('my')) {
    return {
      message: 'Your profile is your first impression! Use 4-6 high-quality photos that show your face clearly and represent different aspects of your life. Include at least one smiling photo and one full-body shot. Avoid group photos as your main picture. Would you like specific tips for your profile?',
      type: 'coaching',
    };
  }

  // Conversation related responses
  if (lowerMessage.includes('conversation') || lowerMessage.includes('message') || lowerMessage.includes('talk')) {
    return {
      message: 'Great conversations start with genuine curiosity! Ask open-ended questions about their interests, share personal stories, and reference something specific from their profile. Avoid generic "hey" messages. Would you like me to suggest some conversation starters based on your matches?',
      type: 'suggestion',
    };
  }

  // Default response
  return {
    message: 'I\'m here to help with all aspects of your dating journey! I can assist with photo ranking strategies, profile optimization, understanding your matches, conversation tips, and analyzing your dating patterns. What specific area would you like to focus on?',
    type: 'question',
  };
};

// Get AI suggestions for photo ranking
const getPhotoRankingSuggestions = async (
  userId: Types.ObjectId,
  sessionId: string,
  currentPhotoId?: string,
  ratingHistory?: any[]
): Promise<{ suggestions: string[]; tips: string[]; encouragement: string }> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
  }

  const userRatings = await PhotoFeedback.find({ viewer_id: userId }).limit(100);
  const ratingCount = userRatings.length;

  const suggestions = [];
  const tips = [];
  let encouragement = '';

  if (ratingCount < 10) {
    suggestions.push('Rate more photos to improve your matches!');
    suggestions.push('Try rating photos from different age groups');
    tips.push('Focus on overall attractiveness rather than specific features');
    tips.push('Be honest with your ratings - it helps the algorithm learn your preferences');
    encouragement = 'Great start! Keep rating to unlock better matches.';
  } else if (ratingCount < 50) {
    suggestions.push('You\'re making good progress! Rate 10 more photos to unlock advanced matching');
    suggestions.push('Try exploring photos from different locations');
    tips.push('Consider what makes someone attractive to you beyond just looks');
    tips.push('Your taste profile is starting to form - keep it up!');
    encouragement = 'You\'re building a strong taste profile! Your matches are getting better.';
  } else {
    suggestions.push('Your taste profile is well-developed! Focus on quality ratings now');
    suggestions.push('Try rating photos that challenge your usual preferences');
    tips.push('You can now focus on refining your preferences');
    tips.push('Your ratings are helping others find better matches too!');
    encouragement = 'Excellent work! Your taste profile is helping create amazing matches.';
  }

  return { suggestions, tips, encouragement };
};

// Get personalized conversation starters
const getConversationStarters = async (
  userId: Types.ObjectId,
  context?: string
): Promise<{ starters: string[]; tips: string[] }> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
  }

  const starters = [
    'What\'s the most interesting place you\'ve traveled to recently?',
    'I noticed we both seem to enjoy [shared interest]. What got you into that?',
    'Your photos suggest you\'re into [activity]. Any recommendations for a beginner?',
    'What\'s been the highlight of your week so far?',
    'I\'m curious about your thoughts on [current topic/trend].',
  ];

  const tips = [
    'Reference something specific from their profile',
    'Ask open-ended questions that invite storytelling',
    'Share something about yourself to encourage reciprocity',
    'Keep it light and positive for the first message',
    'Show genuine curiosity about their interests',
  ];

  return { starters, tips };
};

// Get AI coaching tips
const getCoachingTips = async (
  userId: Types.ObjectId,
  category: string,
  userStats?: any
): Promise<{ tips: string[]; insights: string[]; actionItems: string[] }> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
  }

  const tips = [];
  const insights = [];
  const actionItems = [];

  switch (category) {
    case 'profile_optimization':
      tips.push('Use high-quality, recent photos that show your face clearly');
      tips.push('Include photos that showcase your interests and lifestyle');
      tips.push('Write a bio that\'s authentic and gives conversation starters');
      insights.push('Profiles with 4-6 photos get 3x more matches');
      insights.push('Smiling photos receive 14% more positive ratings');
      actionItems.push('Add 2 more photos showing different aspects of your life');
      actionItems.push('Update your bio to include a conversation starter');
      break;

    case 'matching_strategy':
      tips.push('Be selective but not overly picky with your ratings');
      tips.push('Rate consistently to help the algorithm learn your preferences');
      tips.push('Consider personality compatibility, not just physical attraction');
      insights.push('Users who rate 50+ photos see 40% better match quality');
      insights.push('Balanced rating patterns lead to more mutual matches');
      actionItems.push('Rate 10 more photos this week');
      actionItems.push('Focus on overall compatibility when rating');
      break;

    case 'conversation_skills':
      tips.push('Ask open-ended questions that invite detailed responses');
      tips.push('Share personal stories to create emotional connection');
      tips.push('Listen actively and respond to what they actually say');
      insights.push('Conversations with questions get 60% more responses');
      insights.push('Personal stories increase connection by 45%');
      actionItems.push('Practice asking follow-up questions');
      actionItems.push('Share one personal story in your next conversation');
      break;

    default:
      tips.push('Stay authentic and true to yourself');
      tips.push('Be patient - good matches take time');
      tips.push('Focus on quality connections over quantity');
      insights.push('Authentic profiles perform better long-term');
      insights.push('Quality over quantity leads to better relationships');
      actionItems.push('Review and update your profile monthly');
      actionItems.push('Focus on meaningful conversations');
  }

  return { tips, insights, actionItems };
};

// Process user feedback on AI responses
const processFeedback = async (
  userId: Types.ObjectId,
  sessionId: string,
  messageId: string,
  feedbackType: 'helpful' | 'not_helpful' | 'inappropriate',
  rating?: number,
  comment?: string
): Promise<{ success: boolean; message: string }> => {
  const message = chatMessages.find(
    m => m._id?.toString() === messageId && 
         m.session_id.toString() === sessionId &&
         m.message_type === 'ai'
  );

  if (!message) {
    throw new AppError(StatusCodes.NOT_FOUND, 'AI message not found');
  }

  message.feedback = {
    type: feedbackType,
    rating,
    comment,
  };

  return {
    success: true,
    message: 'Feedback processed successfully. Thank you for helping us improve!',
  };
};

// Get AI analysis of user's dating patterns
const getDatingAnalysis = async (
  userId: Types.ObjectId,
  analysisType?: string
): Promise<{ analysis: any; recommendations: string[]; insights: string[] }> => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
  }

  const userRatings = await PhotoFeedback.find({ viewer_id: userId });
  const receivedRatings = await PhotoFeedback.find({ candidate_id: userId });
  const tasteProfile = await TasteProfile.findOne({ user_id: userId });
  const matches = await Match.find({
    $or: [{ user_a: userId }, { user_b: userId }]
  });

  const analysis = {
    rating_patterns: {
      total_ratings_given: userRatings.length,
      average_attractiveness_given: userRatings.reduce((sum, r) => sum + r.attractiveness, 0) / userRatings.length || 0,
      would_date_percentage: (userRatings.filter(r => r.would_date).length / userRatings.length * 100) || 0,
    },
    attractiveness_score: {
      total_ratings_received: receivedRatings.length,
      average_attractiveness_received: receivedRatings.reduce((sum, r) => sum + r.attractiveness, 0) / receivedRatings.length || 0,
      would_date_percentage_received: (receivedRatings.filter(r => r.would_date).length / receivedRatings.length * 100) || 0,
    },
    matching_performance: {
      total_matches: matches.length,
      mutual_matches: matches.filter(m => m.status === 'mutual_like').length,
      match_success_rate: matches.length > 0 ? (matches.filter(m => m.status === 'mutual_like').length / matches.length * 100) : 0,
    },
    taste_profile_strength: tasteProfile?.confidence_score || 0,
  };

  const recommendations = [];
  const insights = [];

  if (analysis.rating_patterns.total_ratings_given < 50) {
    recommendations.push('Rate more photos to improve your match quality');
    insights.push('Users who rate 50+ photos see significantly better matches');
  }

  if (analysis.rating_patterns.would_date_percentage < 10) {
    recommendations.push('Consider being more open-minded in your ratings');
    insights.push('Very selective users may miss potential great matches');
  } else if (analysis.rating_patterns.would_date_percentage > 80) {
    recommendations.push('Try being more selective to improve match quality');
    insights.push('Being too generous with ratings can dilute match quality');
  }

  if (analysis.attractiveness_score.average_attractiveness_received > 7) {
    insights.push('You\'re receiving high attractiveness ratings - great profile!');
  } else if (analysis.attractiveness_score.average_attractiveness_received < 5) {
    recommendations.push('Consider updating your photos for better results');
    insights.push('High-quality, recent photos significantly improve ratings');
  }

  if (analysis.matching_performance.match_success_rate < 20) {
    recommendations.push('Focus on quality over quantity in your ratings');
    insights.push('Better-matched preferences lead to higher mutual match rates');
  }

  return { analysis, recommendations, insights };
};

export const AIChatService = {
  startChatSession,
  sendMessage,
  getChatHistory,
  getChatSessions,
  endChatSession,
  handleUserAction, // New method for handling Interest/Pass actions
  getPhotoRankingSuggestions,
  getConversationStarters,
  getCoachingTips,
  processFeedback,
  getDatingAnalysis,
};