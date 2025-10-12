import { Types } from 'mongoose';
import { User } from '../user/user.model';
import AppError from '../../../errors/AppError';
import { StatusCodes } from 'http-status-codes';
import { ChatMessage, ChatSession, MatchAction } from './ai-chat.model';

// Advanced AI Features - Memory and Context Management
interface UserMemory {
     previousConversations: string[];
     preferredLanguageStyle: 'casual' | 'formal' | 'friendly';
     mentionedInterests: string[];
     rejectedSuggestions: string[];
     responseTime: 'quick' | 'thoughtful';
     lastActiveTime: Date;
     noMatchAttempts: number;
     lastMood: 'positive' | 'negative' | 'neutral';
}

// Dynamic greeting variations for more human-like behavior
const getRandomGreeting = (firstName: string): string => {
     const hour = new Date().getHours();
     let greetings: string[] = [];

     if (hour < 12) {
          greetings = [
               `Good morning ${firstName}! Hope you're having a great start to your day`,
               `Morning ${firstName}! Ready to find someone special today?`,
               `Hey ${firstName}! Beautiful morning, isn't it? Let's find you someone amazing`,
               `Hi ${firstName}! Starting the day with some matchmaking - I love it!`,
               `Morning ${firstName}! I've got a good feeling about today's matches`,
          ];
     } else if (hour < 17) {
          greetings = [
               `Good afternoon ${firstName}! How's your day going so far?`,
               `Hey ${firstName}! Perfect time for finding your perfect match`,
               `Hi there ${firstName}! Ready for some afternoon matchmaking?`,
               `Afternoon ${firstName}! Let's make your day even better`,
               `Hey ${firstName}! Afternoon energy is perfect for love hunting`,
          ];
     } else {
          greetings = [
               `Good evening ${firstName}! Winding down with some match hunting?`,
               `Hey ${firstName}! Evening is perfect for finding love`,
               `Hi ${firstName}! Let's end your day on a romantic note`,
               `Evening ${firstName}! Time to find someone special`,
               `Hey ${firstName}! Evening vibes and romance - perfect combo`,
          ];
     }

     return greetings[Math.floor(Math.random() * greetings.length)];
};

// Sentiment analysis for appropriate responses
const analyzeSentiment = (message: string): 'positive' | 'negative' | 'neutral' => {
     if (!message) return 'neutral';

     const positiveWords = ['great', 'awesome', 'perfect', 'love', 'excited', 'happy', 'amazing', 'wonderful', 'fantastic', 'good'];
     const negativeWords = ['disappointed', 'frustrated', 'sad', 'annoyed', 'tired', 'boring', 'bad', 'terrible', 'awful', 'hate'];

     const words = message.toLowerCase().split(' ');
     let positiveCount = 0;
     let negativeCount = 0;

     words.forEach((word) => {
          if (positiveWords.some((pw) => word.includes(pw))) positiveCount++;
          if (negativeWords.some((nw) => word.includes(nw))) negativeCount++;
     });

     if (positiveCount > negativeCount) return 'positive';
     if (negativeCount > positiveCount) return 'negative';
     return 'neutral';
};

// Emotional response based on user mood
const getEmotionalResponse = (userMood: string): string => {
     const responses = {
          positive: [
               "I can feel your positive energy! That's exactly what attracts the right person",
               'Love that enthusiasm! Your good vibes are contagious',
               "Your optimism is amazing - that's such an attractive quality",
          ],
          negative: [
               'I totally understand that feeling. Dating can be challenging sometimes',
               "Hey, I get it. These things take time, but trust me, it's worth the wait",
               'I hear you. Sometimes the best connections come when we least expect them',
          ],
          neutral: ['I appreciate you being here and giving this a try', "Let's see what we can find for you today", "I'm here to help you find something special"],
     };

     const options = responses[userMood as keyof typeof responses] || responses.neutral;
     return options[Math.floor(Math.random() * options.length)];
};

// Create engaging match stories instead of plain facts
const createMatchStory = (user: any, match: any, matchData: any): string => {
     const stories = [
          `So I found ${match.firstName}! Here's what caught my attention - ${match.firstName} is ${match.age} and actually shares your love for ${matchData.commonInterests[0]}. I have a feeling you two would have endless conversations about it. Plus, they seem to have that same energy you do. What do you think?`,

          `Meet ${match.firstName}! I'm excited about this one. ${match.firstName} is ${match.age} and I noticed you both are into ${matchData.commonInterests[0]}${matchData.commonInterests[1] ? ' and ' + matchData.commonInterests[1] : ''}. Something tells me you'd really click - there's just this compatible vibe I'm picking up. Want to see what you think?`,

          `I've got someone special for you - ${match.firstName}! What drew me to ${match.firstName} for you is the ${matchData.commonInterests[0]} connection, plus ${match.firstName} is ${match.age} which fits perfectly with what you're looking for. I honestly think you two would surprise each other in the best way. Interested?`,

          `Found someone interesting! ${match.firstName}, ${match.age}, and here's why I think you'll like them - you both share a passion for ${matchData.commonInterests[0]}. There's something about ${match.firstName}'s profile that just screams 'compatible' with yours. Ready to take a look?`,
     ];

     return stories[Math.floor(Math.random() * stories.length)];
};

// Advanced no match messages with coaching questions
const getAdvancedNoMatchMessage = (user: any, attempts: number = 0): string => {
     const firstName = user.firstName || 'there';

     const firstTimeMessages = [
          `Hey ${firstName}! I've been carefully going through profiles, and honestly, I want to find you someone truly special, not just anyone. Quality matches take time to find, but that means better connections, right? While we wait for more amazing people to join, tell me - what's the most important thing you're looking for in someone?`,

          `${firstName}, I've looked through everyone available, and here's the thing - I'd rather wait for the right person than suggest someone who's just okay. New people join every day though! Quick question: what's your idea of a perfect first conversation?`,

          `Hi ${firstName}! So I've been selective on purpose because I can tell you deserve someone amazing. The good matches might be taking their time to join, which actually shows they're serious about finding real connections. What's something about yourself that you think people don't notice at first but absolutely should?`,
     ];

     const multipleAttemptsMessages = [
          `${firstName}, I'm being really particular for you because I can see you're someone special. While we're building up our community of awesome people, want to tell me about a time when you felt truly understood by someone? It helps me know what to look for.`,

          `Hey ${firstName}! Still on the hunt for your perfect match, and honestly, I love how patient you're being. Sometimes the best connections happen when we're not forcing it. In the meantime, what's one thing that always makes you smile when you think about it?`,

          `${firstName}, you know what I've noticed? The people who are worth waiting for are usually worth the wait. New members join regularly, so I'm optimistic! Quick question - if you could share one story about yourself that would make someone want to know you better, what would it be?`,
     ];

     const messages = attempts > 2 ? multipleAttemptsMessages : firstTimeMessages;
     return messages[Math.floor(Math.random() * messages.length)];
};

// Time-aware contextual responses
const getTimeAwareContext = (): string => {
     const now = new Date();
     const hour = now.getHours();
     const day = now.getDay();

     if (day === 0 || day === 6) {
          // Weekend
          if (hour < 11) {
               return 'Weekend mornings are perfect for this! Nothing like starting the weekend with some hope for romance';
          } else if (hour > 20) {
               return 'Saturday night match hunting? I love the dedication!';
          }
          return 'Weekend vibes are the best for finding connections';
     }

     if (hour >= 22 || hour <= 6) {
          // Late night/early morning
          return "Late night searching? Either you're really hopeful or you can't sleep thinking about finding someone special";
     }

     if (hour >= 12 && hour <= 14) {
          // Lunch time
          return 'Lunch break matchmaking? I like your priorities!';
     }

     return '';
};

// Simulate human response timing
const simulateHumanDelay = async (messageLength: number): Promise<void> => {
     const wordCount = messageLength / 5;
     const baseTime = (wordCount / 60) * 60 * 1000; // 60 words per minute
     const variance = 0.4;
     const actualTime = baseTime * (1 + (Math.random() - 0.5) * variance);
     const delayTime = Math.min(Math.max(actualTime, 500), 2000); // 1s to 3s

     await new Promise((resolve) => setTimeout(resolve, delayTime));
};

// Store user interaction memory
const getUserMemory = async (userId: Types.ObjectId): Promise<UserMemory> => {
     // Get from session or database - simplified version
     const session = await ChatSession.findOne({ user_id: userId, status: 'active' });
     return {
          previousConversations: [],
          preferredLanguageStyle: 'friendly',
          mentionedInterests: [],
          rejectedSuggestions: [],
          responseTime: 'thoughtful',
          lastActiveTime: new Date(),
          noMatchAttempts: session?.shown_users?.length || 0,
          lastMood: 'neutral',
     };
};

const updateUserMemory = async (userId: Types.ObjectId, interaction: any): Promise<void> => {
     // Update user memory based on interactions
     const session = await ChatSession.findOneAndUpdate(
          { user_id: userId, status: 'active' },
          {
               $inc: { interaction_count: 1 },
               $set: { last_interaction: new Date() },
          },
          { upsert: true },
     );
};

// Get current match suggestion for user
const getCurrentMatch = async (
     userId: Types.ObjectId,
): Promise<{
     currentMatch: any;
     hasMoreMatches: boolean;
     sessionId: string;
     message?: string;
}> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     // Get user memory for personalization
     const memory = await getUserMemory(userId);

     // Get or create active session
     let session = await ChatSession.findOne({
          user_id: userId,
          status: 'active',
     });

     if (!session) {
          session = await ChatSession.create({
               user_id: userId,
               shown_users: [],
               user_preferences: '',
               status: 'active',
          });
     }

     let currentMatch = null;
     let message = '';

     // Check if there's already a current match in session
     if (session.current_match_user_id) {
          const matchUser = await User.findById(session.current_match_user_id);
          if (matchUser) {
               // Calculate match score for existing current match
               const matchData = calculateEnhancedMatchScore(user, matchUser, session.user_preferences);
               currentMatch = {
                    user: matchUser,
                    matchScore: matchData.score,
                    commonInterests: matchData.commonInterests,
                    reasons: matchData.reasons,
                    distance: matchData.distance,
               };

               // Create engaging story-based message
               const timeContext = getTimeAwareContext();
               const storyMessage = createMatchStory(user, matchUser, matchData);
               message = timeContext ? `${timeContext} ${storyMessage}` : storyMessage;
          } else {
               // Current match user doesn't exist anymore, find new one
               session.current_match_user_id = undefined;
               await session.save();
          }
     }

     // If no current match, find a new one
     if (!currentMatch) {
          // Add small delay for human-like behavior
          await simulateHumanDelay(100);

          currentMatch = await findBestMatch(userId, session);

          if (currentMatch) {
               // Update session with new current match
               session.current_match_user_id = currentMatch.user._id;
               await session.save();

               // Create personalized message
               const storyMessage = createMatchStory(user, currentMatch.user, currentMatch);
               const timeContext = getTimeAwareContext();
               message = timeContext ? `${timeContext} ${storyMessage}` : storyMessage;
          } else {
               // Clear current match if no matches available
               session.current_match_user_id = undefined;
               await session.save();
               message = getAdvancedNoMatchMessage(user, memory.noMatchAttempts);
          }
     }

     // Update user memory
     await updateUserMemory(userId, { action: 'get_current_match' });

     // Check if there are more potential matches
     const hasMoreMatches = await checkForMoreMatches(userId, session);

     return {
          currentMatch,
          hasMoreMatches,
          sessionId: session._id.toString(),
          message,
     };
};

const getMatchmaking = async (
     userId: Types.ObjectId,
     userMessage?: string,
): Promise<{
     greeting: string;
     currentMatch: any;
     hasMoreMatches: boolean;
     sessionId: string;
}> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     // Analyze user message sentiment for personalized response
     const userMood = userMessage ? analyzeSentiment(userMessage) : 'neutral';

     // Add realistic delay
     await simulateHumanDelay(userMessage?.length || 50);

     // Get or create active session
     let session = await ChatSession.findOne({
          user_id: userId,
          status: 'active',
     });

     if (!session) {
          session = await ChatSession.create({
               user_id: userId,
               shown_users: [],
               user_preferences: userMessage || '',
               status: 'active',
          });
     } else if (userMessage) {
          // Update preferences if user provides new input
          session.user_preferences = userMessage;
          await session.save();
     }

     // Generate dynamic greeting with emotional intelligence
     const baseGreeting = getRandomGreeting(user.firstName || 'there');
     const emotionalResponse = getEmotionalResponse(userMood);
     const timeContext = getTimeAwareContext();

     const greeting = `${baseGreeting} ${emotionalResponse}${timeContext ? ` ${timeContext}` : ''}`;

     // Find a match
     const match = await findBestMatch(userId, session);

     let matchMessage = '';
     if (match) {
          matchMessage = createMatchStory(user, match.user, match);
     } else {
          const memory = await getUserMemory(userId);
          matchMessage = getAdvancedNoMatchMessage(user, memory.noMatchAttempts);
     }

     const fullMessage = `${greeting}\n\n${matchMessage}`;

     // Save AI message to database
     await ChatMessage.create({
          session_id: session._id,
          user_id: userId,
          message: fullMessage,
          message_type: 'ai',
          match_data: match
               ? {
                      user_id: match.user._id,
                      user_name: match.user.firstName,
                      user_age: match.user.age,
                      match_score: match.matchScore,
                      common_interests: match.commonInterests,
                      distance: match.distance,
                 }
               : undefined,
     });

     // Update session with current match
     if (match) {
          session.current_match_user_id = match.user._id;
          await session.save();
     } else {
          // Clear current match if no matches available
          session.current_match_user_id = undefined;
          await session.save();
     }

     // Update user memory
     await updateUserMemory(userId, { message: userMessage, mood: userMood });

     // Check if there are more potential matches
     const hasMoreMatches = await checkForMoreMatches(userId, session);

     return {
          greeting: fullMessage,
          currentMatch: match,
          hasMoreMatches,
          sessionId: session._id.toString(),
     };
};

const sendUserMessage = async (
     userId: Types.ObjectId,
     userMessage: string,
): Promise<{
     userMessage: any;
     aiResponse: any;
     currentMatch: any;
     hasMoreMatches: boolean;
}> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     // Get or create active session
     let session = await ChatSession.findOne({
          user_id: userId,
          status: 'active',
     });

     if (!session) {
          session = await ChatSession.create({
               user_id: userId,
               shown_users: [],
               user_preferences: '',
               status: 'active',
          });
     }

     // Save user message first
     const savedUserMessage = await ChatMessage.create({
          session_id: session._id,
          user_id: userId,
          message: userMessage,
          message_type: 'user',
     });

     // Analyze user message and determine response type
     let aiResponseText = '';
     let currentMatch = null;

     // Check if it's a quick question first
     const quickResponse = await handleQuickQuestions(userMessage, userId.toString());

     if (quickResponse) {
          // It's a quick question - just respond without changing match
          aiResponseText = quickResponse;

          // Keep existing current match if any
          if (session.current_match_user_id) {
               const matchUser = await User.findById(session.current_match_user_id);
               if (matchUser) {
                    const matchData = calculateEnhancedMatchScore(user, matchUser, session.user_preferences);
                    currentMatch = {
                         user: matchUser,
                         matchScore: matchData.score,
                         commonInterests: matchData.commonInterests,
                         reasons: matchData.reasons,
                         distance: matchData.distance,
                    };
               }
          }
     } else {
          // It's a preference/requirement message - find new match based on preferences

          // UPDATE: Check if user is giving new preferences/requirements
          const isPreferenceMessage = checkIfPreferenceMessage(userMessage);

          if (isPreferenceMessage) {
               // Update user preferences
               session.user_preferences = userMessage;

               // IMPORTANT: Clear current match to find new one based on preferences
               session.current_match_user_id = null;
               await session.save();

               // Find NEW match based on updated preferences
               const newMatch = await findBestMatch(userId, session);

               if (newMatch) {
                    // Set as current match
                    session.current_match_user_id = newMatch.user._id;
                    await session.save();

                    currentMatch = newMatch;

                    // Generate response based on preference matching
                    const userMood = analyzeSentiment(userMessage);
                    const emotionalResponse = getEmotionalResponse(userMood);
                    const matchStory = createPreferenceBasedMatchStory(user, newMatch.user, newMatch, userMessage);

                    aiResponseText = `${emotionalResponse} I totally understand what you're looking for! ${matchStory}`;
               } else {
                    // No matches found for the specific preferences
                    const memory = await getUserMemory(userId);
                    aiResponseText = `I understand your preferences! ${getAdvancedNoMatchMessage(user, memory.noMatchAttempts)} Don't worry, new people join regularly who might match exactly what you're looking for.`;
               }
          } else {
               // Regular conversation - maintain current match
               if (session.current_match_user_id) {
                    const matchUser = await User.findById(session.current_match_user_id);

                    if (matchUser) {
                         // Return existing match with conversational response
                         const matchData = calculateEnhancedMatchScore(user, matchUser, session.user_preferences);
                         currentMatch = {
                              user: matchUser,
                              matchScore: matchData.score,
                              commonInterests: matchData.commonInterests,
                              reasons: matchData.reasons,
                              distance: matchData.distance,
                         };

                         // Generate conversational AI response about current match
                         const responses = [
                              `I can see you're interested in chatting! I still think ${matchUser.firstName} could be a great match for you. What do you think about them?`,
                              `Thanks for sharing that with me! Speaking of connections, how are you feeling about ${matchUser.firstName}? They seem like they'd match your energy.`,
                              `I love our conversation! By the way, I'm still excited about ${matchUser.firstName} as a potential match for you. Ready to make a decision?`,
                         ];

                         aiResponseText = responses[Math.floor(Math.random() * responses.length)];
                    } else {
                         // Clear invalid match and find new one
                         session.current_match_user_id = null;
                         await session.save();
                    }
               }

               // If no current match, find new one and create introduction
               if (!currentMatch) {
                    const newMatch = await findBestMatch(userId, session);

                    if (newMatch) {
                         // Set as current match
                         session.current_match_user_id = newMatch.user._id;
                         await session.save();

                         currentMatch = newMatch;

                         // Create engaging introduction based on user's message
                         const userMood = analyzeSentiment(userMessage);
                         const emotionalResponse = getEmotionalResponse(userMood);
                         const matchStory = createMatchStory(user, newMatch.user, newMatch);

                         aiResponseText = `${emotionalResponse} ${matchStory}`;
                    } else {
                         // No matches available
                         const memory = await getUserMemory(userId);
                         aiResponseText = getAdvancedNoMatchMessage(user, memory.noMatchAttempts);
                    }
               }
          }
     }

     // Save AI response
     const savedAiMessage = await ChatMessage.create({
          session_id: session._id,
          user_id: userId,
          message: aiResponseText,
          message_type: 'ai',
          match_data: currentMatch
               ? {
                      user_id: currentMatch.user._id,
                      user_firstName: currentMatch.user.firstName,
                      user_lastName: currentMatch.user.lastName,
                      user_age: currentMatch.user.age,
                      user_gender: currentMatch.user.gender,
                      user_image: currentMatch.user.image || [], // FIXED: Add complete user info
                      match_score: currentMatch.matchScore,
                      common_interests: currentMatch.commonInterests,
                      distance: currentMatch.distance,
                 }
               : undefined,
     });

     // Check for more matches
     const hasMoreMatches = await checkForMoreMatches(userId, session);

     return {
          userMessage: savedUserMessage,
          aiResponse: savedAiMessage,
          currentMatch,
          hasMoreMatches,
     };
};

// Helper function to check if message contains preferences/requirements
const checkIfPreferenceMessage = (message: string): boolean => {
     const lowerMessage = message.toLowerCase();

     // Keywords that indicate user is giving preferences
     const preferenceKeywords = [
          'i want',
          'i like',
          'i prefer',
          'i need',
          'looking for',
          'find me',
          'interested in',
          'type of',
          'kind of',
          'should be',
          'must be',
          'age',
          'height',
          'education',
          'job',
          'profession',
          'hobby',
          'interest',
          'religion',
          'lifestyle',
          'personality',
          'trait',
          'quality',
          'ami chai',
          'amar posondo',
          'khuje deo',
          'ai rokom',
          'ei type',
          'boyos',
          'education',
          'chakri',
          'hobby',
          'interest',
     ];

     // Check if message contains preference keywords
     const hasPreferenceKeywords = preferenceKeywords.some((keyword) => lowerMessage.includes(keyword));

     // Also check if message is longer and descriptive (likely preferences)
     const isDescriptive = message.length > 30 && !message.includes('?');

     return hasPreferenceKeywords || isDescriptive;
};

// Create match story based on user preferences
const createPreferenceBasedMatchStory = (user: any, match: any, matchData: any, userPreferences: string): string => {
     const firstName = user.firstName || 'there';
     const matchName = match.firstName;
     const matchAge = match.age;

     // Analyze what user mentioned in preferences
     const prefs = userPreferences.toLowerCase();
     let matchingAspects = [];

     if (prefs.includes('age') || prefs.includes('boyos')) {
          matchingAspects.push(`${matchName} is ${matchAge} which fits perfectly`);
     }

     if (prefs.includes('education') || prefs.includes('educated')) {
          if (match.eduJob?.educationLevel) {
               matchingAspects.push(`${matchName} has ${match.eduJob.educationLevel} education`);
          }
     }

     if (prefs.includes('job') || prefs.includes('profession') || prefs.includes('chakri')) {
          if (match.eduJob?.jobTitle) {
               matchingAspects.push(`works as ${match.eduJob.jobTitle}`);
          }
     }

     if (matchData.commonInterests && matchData.commonInterests.length > 0) {
          matchingAspects.push(`shares your interest in ${matchData.commonInterests[0]}`);
     }

     const aspects = matchingAspects.length > 0 ? matchingAspects.slice(0, 2).join(' and ') : `has a ${matchData.score}% compatibility with what you described`;

     const stories = [
          `Based on what you told me, I found ${matchName}! ${aspects}. I think ${matchName} matches exactly what you're looking for. What do you think?`,

          `Perfect! Here's ${matchName} who fits your preferences - ${aspects}. I have a really good feeling about this match for you!`,

          `Found someone special based on your requirements! Meet ${matchName} - ${aspects}. This could be exactly what you're looking for!`,
     ];

     return stories[Math.floor(Math.random() * stories.length)];
};

// Updated getChatHistory to include initial match and greeting for first-time users
const getChatHistory = async (
     userId: Types.ObjectId,
     limit: number = 50,
): Promise<{
     messages: any[];
     currentMatch: any;
     sessionId: string;
     hasMoreMatches: boolean;
}> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     let session = await ChatSession.findOne({
          user_id: userId,
          status: 'active',
     });

     let isNewSession = false;

     if (!session) {
          // Create new session for first-time user
          session = await ChatSession.create({
               user_id: userId,
               shown_users: [],
               user_preferences: '',
               status: 'active',
          });
          isNewSession = true;
     }

     // Get existing messages
     let messages = await ChatMessage.find({
          session_id: session._id,
     })
          .sort({ createdAt: -1 })
          .limit(limit)
          .populate('user_id', 'firstName lastName')
          .lean();

     // If new session or no messages, create initial greeting with match
     if (isNewSession || messages.length === 0) {
          // Find initial match for new user
          const initialMatch = await findBestMatch(userId, session);

          let greetingMessage = '';

          if (initialMatch) {
               // Set as current match
               session.current_match_user_id = initialMatch.user._id;
               await session.save();

               // Create welcome greeting with match
               const baseGreeting = getRandomGreeting(user.firstName || 'there');
               const matchStory = createMatchStory(user, initialMatch.user, initialMatch);
               greetingMessage = `${baseGreeting}\n\n${matchStory}`;

               const isExist = await User.findById(initialMatch.user._id).select('images firstName lastName ');
               // Save initial AI greeting message
               const initialAiMessage = await ChatMessage.create({
                    session_id: session._id,
                    user_id: userId,
                    message: greetingMessage,
                    message_type: 'ai',
                    match_data: {
                         user_id: initialMatch.user._id,
                         user_firstName: isExist?.firstName || initialMatch.user.firstName,
                         user_lastName: isExist?.lastName || initialMatch.user.lastName,
                         user_image: isExist?.image || initialMatch.user.image,
                         user_age: initialMatch.user.age,
                         match_score: initialMatch.matchScore,
                         common_interests: initialMatch.commonInterests,
                         distance: initialMatch.distance,
                    },
               });

               messages = [initialAiMessage];
          } else {
               // No matches available for new user
               greetingMessage = `${getRandomGreeting(user.firstName || 'there')}\n\n${getAdvancedNoMatchMessage(user, 0)}`;

               // Save no-match greeting
               const initialAiMessage = await ChatMessage.create({
                    session_id: session._id,
                    user_id: userId,
                    message: greetingMessage,
                    message_type: 'ai',
               });

               messages = [initialAiMessage];
          }
     }

     // Get current match info
     let currentMatch = null;
     if (session.current_match_user_id) {
          const matchUser = await User.findById(session.current_match_user_id);
          if (matchUser) {
               const matchData = calculateEnhancedMatchScore(user, matchUser, session.user_preferences);
               currentMatch = {
                    user: matchUser,
                    matchScore: matchData.score,
                    commonInterests: matchData.commonInterests,
                    reasons: matchData.reasons,
                    distance: matchData.distance,
               };
          } else {
               // Clear invalid match
               session.current_match_user_id = null;
               await session.save();
          }
     }

     const hasMoreMatches = await checkForMoreMatches(userId, session);

     return {
          messages: messages.reverse(), // Reverse to show chronological order (oldest first)
          currentMatch,
          sessionId: session._id.toString(),
          hasMoreMatches,
     };
};

// Handle pass or interest action with enhanced responses
const handleAction = async (
     userId: Types.ObjectId,
     action: 'pass' | 'interest',
     targetUserId: string,
): Promise<{
     message: string;
     nextMatch: any;
     hasMoreMatches: boolean;
}> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const session = await ChatSession.findOne({
          user_id: userId,
          status: 'active',
     });

     if (!session) {
          throw new AppError(StatusCodes.NOT_FOUND, 'No active session found');
     }

     // Add human-like delay
     await simulateHumanDelay(30);

     // Save the action
     await MatchAction.findOneAndUpdate(
          { user_id: userId, target_user_id: new Types.ObjectId(targetUserId) },
          {
               user_id: userId,
               target_user_id: new Types.ObjectId(targetUserId),
               action,
               session_id: session._id,
          },
          { upsert: true, new: true },
     );

     // Add to shown users
     if (!session.shown_users.includes(new Types.ObjectId(targetUserId))) {
          session.shown_users.push(new Types.ObjectId(targetUserId));
          await session.save();
     }

     // Create personalized response based on action
     let responseMessages = [];
     if (action === 'interest') {
          // Check if it's a mutual match
          const mutualAction = await MatchAction.findOne({
               user_id: new Types.ObjectId(targetUserId),
               target_user_id: userId,
               action: 'interest',
          });

          if (mutualAction) {
               const targetUser = await User.findById(targetUserId);
               responseMessages = [
                    `Amazing! It's a match with ${targetUser?.firstName}! They're interested in you too. This is so exciting - you two are going to have great conversations!`,
                    `YES! ${targetUser?.firstName} likes you back! I had a feeling you two would connect. Time to start chatting!`,
                    `Perfect match! ${targetUser?.firstName} was hoping you'd be interested too. I love when my instincts are right!`,
               ];
          } else {
               responseMessages = [
                    "Great choice! I can totally see why you're interested. I've noted it and hopefully they'll feel the same way. Let me find you another amazing option",
                    "Love that! Your taste is spot on. I'll make sure they know you're interested. Now, let me show you someone else who caught my eye",
                    "Perfect! I had a good feeling you'd like them. Fingers crossed they feel the same! Meanwhile, here's another great match",
               ];
          }
     } else {
          responseMessages = [
               "No worries at all! Trust your instincts - chemistry is so personal. Let me find someone who's more your type",
               "Totally understand! Not every connection is meant to be. That's what makes finding the right one so special",
               "I get it! Sometimes the vibe just isn't there, and that's perfectly fine. Let me show you someone different",
          ];
     }

     let responseMessage = responseMessages[Math.floor(Math.random() * responseMessages.length)];

     // Find next match
     const nextMatch = await findBestMatch(userId, session);
     const memory = await getUserMemory(userId);

     if (nextMatch) {
          const nextMatchStory = createMatchStory(user, nextMatch.user, nextMatch);
          responseMessage += `\n\n${nextMatchStory}`;

          // Update session with new current match
          session.current_match_user_id = nextMatch.user._id;
          await session.save();
     } else {
          responseMessage += `\n\n${getAdvancedNoMatchMessage(user, memory.noMatchAttempts + 1)}`;
          // Clear current match if no matches available
          session.current_match_user_id = undefined;
          await session.save();
     }

     // Save AI response
     await ChatMessage.create({
          session_id: session._id,
          user_id: userId,
          message: responseMessage,
          message_type: 'ai',
          match_data: nextMatch
               ? {
                      user_id: nextMatch.user._id,
                      user_name: nextMatch.user.firstName,
                      user_age: nextMatch.user.age,
                      match_score: nextMatch.matchScore,
                      common_interests: nextMatch.commonInterests,
                      distance: nextMatch.distance,
                 }
               : undefined,
     });

     // Update memory
     await updateUserMemory(userId, { action: action, target: targetUserId });

     const hasMoreMatches = await checkForMoreMatches(userId, session);

     return {
          message: responseMessage,
          nextMatch,
          hasMoreMatches,
     };
};

const getInterest = async (targetUserId: Types.ObjectId, userId: Types.ObjectId) => {
     const interest = await MatchAction.findOneAndUpdate(
          { user_id: userId, target_user_id: targetUserId },
          { user_id: userId, target_user_id: targetUserId, action: 'interest' },
          { upsert: true, new: true },
     );
     if (!interest) {
          throw new AppError(StatusCodes.NOT_FOUND, 'Interest not found');
     }
     return interest;
};
// Enhanced find best match with more sophisticated scoring
const findBestMatch = async (userId: Types.ObjectId, session: any) => {
     const user = await User.findById(userId);
     if (!user) return null;

     // Get users that current user has already seen or acted on
     const passedUsers = await MatchAction.find({ user_id: userId }).distinct('target_user_id');
     const allShownUsers = [...session.shown_users, ...passedUsers];

     // Build match query based on user preferences
     const matchQuery: any = {
          _id: { $ne: userId, $nin: allShownUsers },
          isDeleted: { $ne: true },
          status: 'active',
     };

     // Filter by likeToMeet preferences
     if (user.likeToMeet && user.likeToMeet.length > 0) {
          matchQuery.gender = { $in: user.likeToMeet };
     }

     // Dynamic age range based on user's age
     if (user.age) {
          const ageRange = user.age < 25 ? 3 : user.age < 35 ? 5 : 7;
          matchQuery.age = {
               $gte: Math.max(18, user.age - ageRange),
               $lte: user.age + ageRange,
          };
     }

     // Find potential matches
     const potentialMatches = await User.find(matchQuery).limit(30);

     if (potentialMatches.length === 0) return null;

     // Calculate match scores with enhanced algorithm
     const scoredMatches = potentialMatches.map((match) => {
          const score = calculateEnhancedMatchScore(user, match, session.user_preferences);
          return {
               user: match,
               matchScore: score.score,
               commonInterests: score.commonInterests,
               reasons: score.reasons,
               distance: score.distance,
          };
     });

     // Sort by score and add some randomness to top matches for variety
     scoredMatches.sort((a, b) => b.matchScore - a.matchScore);

     // Add some randomness to top 5 matches to avoid always showing the same person first
     const topMatches = scoredMatches.slice(0, Math.min(5, scoredMatches.length));
     if (topMatches.length > 1) {
          const randomIndex = Math.floor(Math.random() * Math.min(3, topMatches.length));
          return topMatches[randomIndex];
     }

     return scoredMatches[0] || null;
};

// Enhanced match scoring algorithm
const calculateEnhancedMatchScore = (user: any, candidate: any, preferences: string = '') => {
     let score = 0;
     const commonInterests: string[] = [];
     const reasons: string[] = [];
     let distance = 0;

     // Age compatibility with graduated scoring (max 25 points)
     const ageDiff = Math.abs((user.age || 25) - (candidate.age || 25));
     if (ageDiff <= 2) {
          score += 25;
          reasons.push('Perfect age match');
     } else if (ageDiff <= 5) {
          score += 20;
          reasons.push('Similar age');
     } else if (ageDiff <= 10) {
          score += 10;
     }

     // Enhanced interests matching (max 35 points)
     const userInterests = [
          ...(user.interests?.hobbies || []),
          ...(user.interests?.entertainment || []),
          ...(user.interests?.fitnessAndSports || []),
          ...(user.interests?.creativeOutlets || []),
          ...(user.interests?.musicGenres || []),
     ];
     const candidateInterests = [
          ...(candidate.interests?.hobbies || []),
          ...(candidate.interests?.entertainment || []),
          ...(candidate.interests?.fitnessAndSports || []),
          ...(candidate.interests?.creativeOutlets || []),
          ...(candidate.interests?.musicGenres || []),
     ];

     userInterests.forEach((interest) => {
          if (candidateInterests.includes(interest)) {
               commonInterests.push(interest);
               score += 7; // Increased weight for interests
          }
     });

     if (commonInterests.length >= 3) {
          reasons.push(`Amazing compatibility in ${commonInterests.slice(0, 2).join(', ')} and more`);
     } else if (commonInterests.length > 0) {
          reasons.push(`Shared passion for ${commonInterests.slice(0, 2).join(' and ')}`);
     }

     // Education and career compatibility (max 20 points)
     if (user.eduJob?.educationLevel && candidate.eduJob?.educationLevel) {
          const educationLevels = ['High School', 'Diploma', 'Bachelors', 'Masters', 'PhD'];
          const userEduIndex = educationLevels.indexOf(user.eduJob.educationLevel);
          const candidateEduIndex = educationLevels.indexOf(candidate.eduJob.educationLevel);

          if (Math.abs(userEduIndex - candidateEduIndex) === 0) {
               score += 20;
               reasons.push('Same education level');
          } else if (Math.abs(userEduIndex - candidateEduIndex) <= 1) {
               score += 15;
               reasons.push('Compatible education background');
          }
     }

     // Enhanced lifestyle compatibility (max 20 points)
     let lifestyleMatches = 0;
     const lifestyleFactors = ['weekends', 'traveling', 'sleepingStyle', 'loveStyle'];

     lifestyleFactors.forEach((factor) => {
          if (user.lifestyle?.[factor] && candidate.lifestyle?.[factor] && user.lifestyle[factor] === candidate.lifestyle[factor]) {
               lifestyleMatches += 5;
          }
     });

     score += lifestyleMatches;
     if (lifestyleMatches >= 15) {
          reasons.push('Very similar lifestyle');
     } else if (lifestyleMatches >= 10) {
          reasons.push('Compatible lifestyle choices');
     }

     // Location proximity with enhanced scoring (max 15 points)
     if (user.location && candidate.location && user.location.coordinates && candidate.location.coordinates) {
          distance = calculateDistance(user.location.coordinates[1], user.location.coordinates[0], candidate.location.coordinates[1], candidate.location.coordinates[0]);

          if (distance <= 5) {
               score += 15;
               reasons.push('Lives very close by');
          } else if (distance <= 15) {
               score += 10;
               reasons.push('Lives nearby');
          } else if (distance <= 50) {
               score += 5;
          }
     }

     // Enhanced preference matching (max 15 points)
     if (preferences) {
          const prefKeywords = preferences.toLowerCase().split(/\s+/);
          const candidateText = [
               candidate.aboutMe || '',
               ...(candidate.interests?.hobbies || []),
               candidate.eduJob?.jobTitle || '',
               candidate.religion || '',
               candidate.personalTraitsInspire?.join(' ') || '',
          ]
               .join(' ')
               .toLowerCase();

          let prefMatches = 0;
          prefKeywords.forEach((keyword) => {
               if (keyword.length > 2 && candidateText.includes(keyword)) {
                    prefMatches += 3;
               }
          });

          score += Math.min(prefMatches, 15);
          if (prefMatches >= 9) {
               reasons.push('Perfect match for your preferences');
          } else if (prefMatches >= 6) {
               reasons.push('Matches your preferences well');
          }
     }

     // Profile completeness bonus (max 10 points)
     let completenessScore = 0;
     if (candidate.image && candidate.image.length >= 3) completenessScore += 3;
     if (candidate.aboutMe && candidate.aboutMe.length > 50) completenessScore += 3;
     if (candidate.interests && Object.keys(candidate.interests).length > 2) completenessScore += 2;
     if (candidate.eduJob?.jobTitle) completenessScore += 2;

     score += completenessScore;

     // Ensure score is between 0-100
     score = Math.min(Math.max(score, 0), 100);

     // Add variety in reasons if score is high but reasons are few
     if (score > 70 && reasons.length < 2) {
          reasons.push('Great overall compatibility');
     }

     return {
          score: Math.round(score),
          commonInterests: commonInterests.slice(0, 4), // Show more interests
          reasons,
          distance: Math.round(distance * 10) / 10,
     };
};

// Check if there are more potential matches
const checkForMoreMatches = async (userId: Types.ObjectId, session: any): Promise<boolean> => {
     const user = await User.findById(userId);
     if (!user) return false;

     const passedUsers = await MatchAction.find({ user_id: userId }).distinct('target_user_id');
     const allShownUsers = [...session.shown_users, ...passedUsers];

     const matchQuery: any = {
          _id: { $ne: userId, $nin: allShownUsers },
          isDeleted: { $ne: true },
          status: 'active',
     };

     if (user.likeToMeet && user.likeToMeet.length > 0) {
          matchQuery.gender = { $in: user.likeToMeet };
     }

     const count = await User.countDocuments(matchQuery);
     return count > 0;
};

// Enhanced quick questions handler with more natural responses
const handleQuickQuestions = async (message: string, id: string): Promise<string | null> => {
     const user = await User.findById(id);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     // Add human-like delay
     await simulateHumanDelay(message.length);

     const lowerMessage = message.toLowerCase();
     const userMood = analyzeSentiment(message);
     const firstName = user.firstName || 'there';

     // Enhanced love compatibility questions
     if (lowerMessage.includes('love compatibility') || lowerMessage.includes('compatibility')) {
          return await getEnhancedLoveCompatibilityAdvice(user, userMood);
     }

     // Enhanced date idea questions
     if (lowerMessage.includes('date idea') || lowerMessage.includes('romantic date') || (lowerMessage.includes('date') && lowerMessage.includes('idea'))) {
          return getPersonalizedDateIdea(user, userMood);
     }

     // Enhanced profile tips
     if (lowerMessage.includes('profile tip') || lowerMessage.includes('improve profile')) {
          return getAdvancedProfileTips(user, userMood);
     }

     // Enhanced conversation starters
     if (lowerMessage.includes('conversation starter') || lowerMessage.includes('what to say') || lowerMessage.includes('first message')) {
          return getSmartConversationStarters(user, userMood);
     }

     // Enhanced attraction tips
     if (lowerMessage.includes('more attractive') || lowerMessage.includes('attraction tip')) {
          return getPersonalizedAttractionTips(user, userMood);
     }

     // Enhanced relationship advice
     if (lowerMessage.includes('relationship advice') || lowerMessage.includes('dating advice')) {
          return getContextualRelationshipAdvice(user, userMood);
     }

     // Enhanced confidence boost
     if (lowerMessage.includes('confidence') || lowerMessage.includes('nervous') || lowerMessage.includes('shy')) {
          return getPersonalizedConfidenceBoost(user, userMood);
     }

     // Enhanced red flags
     if (lowerMessage.includes('red flag') || lowerMessage.includes('warning sign')) {
          return getModernRedFlagAdvice(userMood);
     }

     // Enhanced first date tips
     if (lowerMessage.includes('first date') && lowerMessage.includes('tip')) {
          return getPersonalizedFirstDateTips(user, userMood);
     }

     // Enhanced no matches advice
     if (lowerMessage.includes('no match') || lowerMessage.includes('not getting match')) {
          return getAdvancedNoMatchesAdvice(user, userMood);
     }

     return null; // Not a quick question
};

// Enhanced love compatibility with deep personalization
const getEnhancedLoveCompatibilityAdvice = async (user: any, mood: string): Promise<string> => {
     const compatibilityFactors = [];
     let score = 0;
     const firstName = user.firstName || 'you';

     // Comprehensive profile analysis
     if (user.interests?.hobbies?.length > 0) {
          compatibilityFactors.push(`Your interests in ${user.interests.hobbies.slice(0, 2).join(' and ')} show you're a well-rounded person`);
          score += 20;
     }

     if (user.eduJob?.educationLevel) {
          compatibilityFactors.push(`Your ${user.eduJob.educationLevel} background shows ambition and growth mindset`);
          score += 15;
     }

     if (user.aboutMe && user.aboutMe.length > 50) {
          compatibilityFactors.push(`Your thoughtful self-description shows emotional intelligence`);
          score += 15;
     }

     if (user.image && user.image.length >= 4) {
          compatibilityFactors.push(`Your varied photos show confidence and authenticity`);
          score += 20;
     }

     if (user.lifestyle?.weekends) {
          compatibilityFactors.push(`Your weekend style helps others envision life with you`);
          score += 10;
     }

     const compatibilityLevel = score >= 70 ? 'Excellent' : score >= 50 ? 'Very Good' : score >= 30 ? 'Good' : 'Developing';

     const moodResponses = {
          positive: `${firstName}, I love your positive energy! Here's your compatibility breakdown:`,
          negative: `${firstName}, I can sense some concern, but let me show you your strengths:`,
          neutral: `${firstName}, let me give you an honest assessment of your compatibility potential:`,
     };

     return `${moodResponses[mood as keyof typeof moodResponses]}

**Your Love Compatibility Score: ${score}/80 (${compatibilityLevel})**

**Your Strengths:**
${compatibilityFactors.map((factor) => `• ${factor}`).join('\n')}

**Growth Areas:**
${score < 60 ? '• Consider adding more photos that show your personality\n• Share more about your passions in your bio\n• Be more specific about your interests' : "• You're doing amazing! Focus on being genuinely yourself\n• Stay open to unexpected connections\n• Trust the process - quality takes time"}

The beautiful thing about compatibility is that it's not just about perfection - it's about finding someone who appreciates your authentic self. ${compatibilityLevel === 'Excellent' ? "You're absolutely ready for something special!" : "You're building something beautiful, and the right person will see it!"}`;
};

// Personalized date ideas based on user profile and mood
const getPersonalizedDateIdea = (user: any, mood: string): string => {
     const interests = [...(user.interests?.hobbies || []), ...(user.interests?.entertainment || []), ...(user.interests?.fitnessAndSports || []), ...(user.interests?.creativeOutlets || [])];

     const firstName = user.firstName || 'there';
     let dateIdeas = [];

     // Mood-based intro
     const moodIntros = {
          positive: `${firstName}, I can feel your excitement! Here are some amazing date ideas perfect for you:`,
          negative: `${firstName}, let me suggest some uplifting date ideas that might spark some joy:`,
          neutral: `${firstName}, here are some thoughtful date ideas tailored just for you:`,
     };

     // Interest-based personalization
     if (interests.includes('travel') || interests.includes('adventure')) {
          dateIdeas.push('🗺️ **Adventure Date**: Explore a local hiking trail or discover a new neighborhood together - your adventurous spirit will shine!');
     }

     if (interests.includes('music') || interests.includes('concerts')) {
          dateIdeas.push('🎵 **Music Connection**: Live acoustic session at a cozy venue or even create a playlist together');
     }

     if (interests.includes('cooking') || interests.includes('food')) {
          dateIdeas.push('🍳 **Culinary Journey**: Cook a meal together or explore a local food market - food brings people together beautifully');
     }

     if (interests.includes('art') || interests.includes('photography')) {
          dateIdeas.push('🎨 **Creative Expression**: Art gallery visit followed by creating something together - let your artistic side connect you');
     }

     if (interests.includes('fitness') || interests.includes('sports')) {
          dateIdeas.push('🏃 **Active Connection**: Partner workout class or fun activity like mini golf - shared endorphins create amazing bonds');
     }

     // Default ideas if no specific interests
     if (dateIdeas.length === 0) {
          dateIdeas = [
               '☕ **Coffee & Conversation**: Find that perfect café where you can really talk and connect',
               '🌅 **Golden Hour Walk**: Perfect timing, beautiful scenery, and endless conversation possibilities',
               '📚 **Bookstore Adventure**: Browse together, then discuss your finds over coffee - intellectual connection at its best',
          ];
     }

     // Add mood-appropriate additional suggestions
     if (mood === 'positive') {
          dateIdeas.push('🎪 **Fun Surprise**: Something spontaneous like a local event or pop-up experience - your positive energy will make anything amazing!');
     }

     return `${moodIntros[mood as keyof typeof moodIntros]}

${dateIdeas.slice(0, 4).join('\n\n')}

**Pro tip for you:** The best dates happen when you can be completely yourself. Your authentic personality is your greatest asset, so choose something that lets that shine through!`;
};

// Advanced profile tips with personalization
const getAdvancedProfileTips = (user: any, mood: string): string => {
     const tips = [];
     const strengths = [];
     const firstName = user.firstName || 'you';

     // Analyze current profile
     if (!user.image || user.image.length < 4) {
          tips.push('📸 Add 4-6 high-quality photos showing different sides of your life');
     } else {
          strengths.push('Great photo variety');
     }

     if (!user.aboutMe || user.aboutMe.length < 80) {
          tips.push('✍️ Expand your bio to tell your story (aim for 2-3 engaging sentences)');
     } else {
          strengths.push('Thoughtful self-description');
     }

     if (!user.interests || Object.keys(user.interests).length < 3) {
          tips.push('🎯 Add more interests across different categories to show your personality depth');
     } else {
          strengths.push('Well-rounded interests');
     }

     const moodResponses = {
          positive: `${firstName}, I love that you're actively improving! Here's what I see:`,
          negative: `${firstName}, I understand profile work can feel overwhelming, but you're doing better than you think:`,
          neutral: `${firstName}, here's an honest assessment of your profile:`,
     };

     if (tips.length === 0) {
          return `${moodResponses[mood as keyof typeof moodResponses]}

**Your Profile Strengths:**
${strengths.map((s) => `✅ ${s}`).join('\n')}

**Next Level Tips:**
• Keep your photos updated (refresh every 3-4 months)
• Let your personality shine through your bio
• Be specific about your interests rather than generic
• Show your sense of humor if it comes naturally

You've got a solid foundation! Now it's about fine-tuning and staying authentic. Quality profiles attract quality people, and yours is definitely heading in the right direction!`;
     }

     return `${moodResponses[mood as keyof typeof moodResponses]}

**What's Working:**
${strengths.length > 0 ? strengths.map((s) => `✅ ${s}`).join('\n') : "• You're taking the right steps by being here"}

**Growth Opportunities:**
${tips.join('\n')}

**Remember:** Your profile should feel like a preview of spending time with you. Make it warm, authentic, and genuinely you. The right person will be drawn to your real self, not a perfect version!`;
};

// Smart conversation starters based on user profile
const getSmartConversationStarters = (user: any, mood: string): string => {
     const firstName = user.firstName || 'there';
     const interests = user.interests?.hobbies || [];

     const moodIntros = {
          positive: `${firstName}, your enthusiasm is perfect for great conversations! Here are some starters that work:`,
          negative: `${firstName}, I know starting conversations can feel daunting, but you've got this:`,
          neutral: `${firstName}, here are some proven conversation starters:`,
     };

     let personalizedStarters = [];

     if (interests.length > 0) {
          personalizedStarters.push(`"I noticed we both love ${interests[0]} - what got you into that?"`);
          personalizedStarters.push(`"Your profile shows you're into ${interests[0]} - I'd love to hear about your favorite experience with that"`);
     }

     return `${moodIntros[mood as keyof typeof moodIntros]}

**Profile-Based Starters:**
${personalizedStarters.length > 0 ? personalizedStarters.map((s) => `• ${s}`).join('\n') : '• "I noticed [specific thing from their profile] - what\'s the story behind that?"'}
• "Your photo at [location] looks amazing! What's your favorite thing about that place?"
• "I see you're into [their interest] - any recommendations for someone curious about it?"

**Universal Conversation Starters:**
• "What's been the highlight of your week so far?"
• "If you could be anywhere in the world right now, where would you choose?"
• "What's something you've learned recently that excited you?"

**Your Conversation Style Tips:**
✅ Ask open-ended questions that invite stories
✅ Share something about yourself too - make it a real exchange  
✅ Be genuinely curious about their answers
❌ Avoid interview-mode - keep it natural and flowing

${mood === 'negative' ? 'Remember: everyone appreciates genuine interest and kindness. You have unique perspectives to share!' : "Great conversations happen when both people feel heard and valued. You're going to do wonderfully!"}`;
};

// Calculate distance between two points (Haversine formula)
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
     const R = 6371; // Earth's radius in kilometers
     const dLat = ((lat2 - lat1) * Math.PI) / 180;
     const dLon = ((lon2 - lon1) * Math.PI) / 180;
     const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
     return R * c;
};

// Placeholder functions for remaining enhanced features
const getPersonalizedAttractionTips = (user: any, mood: string): string => {
     return `Here are personalized attraction tips based on your profile and current mood...`;
};

const getContextualRelationshipAdvice = (user: any, mood: string): string => {
     return `Here's relationship advice tailored to your situation and mindset...`;
};

const getPersonalizedConfidenceBoost = (user: any, mood: string): string => {
     return `Here's a confidence boost personalized just for you...`;
};

const getModernRedFlagAdvice = (mood: string): string => {
     return `Here are the modern red flags to watch for in today's dating world...`;
};

const getPersonalizedFirstDateTips = (user: any, mood: string): string => {
     return `Here are first date tips tailored to your personality and style...`;
};

const getAdvancedNoMatchesAdvice = (user: any, mood: string): string => {
     return `Here's personalized advice for improving your match potential...`;
};

export const AIChatService = {
     getCurrentMatch,
     getMatchmaking,
     handleAction,
     handleQuickQuestions,
     sendUserMessage,
     getChatHistory,
     getInterest,
};
