import { z } from 'zod';

const startChatSession = z.object({
     body: z.object({
          context: z
               .object({
                    type: z.enum(['photo_ranking', 'dating_advice', 'match_coaching', 'general']).optional(),
                    photo_ranking: z.boolean().optional(),
                    dating_advice: z.boolean().optional(),
                    match_coaching: z.boolean().optional(),
                    metadata: z.record(z.any()).optional(),
               })
               .optional(),
     }),
});

const sendMessage = z.object({
     params: z.object({
          session_id: z.string().min(1, 'Session ID is required'),
     }),
     body: z.object({
          message: z.string().min(1, 'Message is required').max(1000, 'Message must be less than 1000 characters'),
          message_type: z.enum(['user', 'ai', 'system']).optional().default('user'),
     }),
});

const getChatHistory = z.object({
     params: z.object({
          session_id: z.string().min(1, 'Session ID is required'),
     }),
     query: z.object({
          page: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 1)),
          limit: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 50)),
     }),
});

const getChatSessions = z.object({
     query: z.object({
          page: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 1)),
          limit: z
               .string()
               .optional()
               .transform((val) => (val ? parseInt(val) : 20)),
          status: z.enum(['active', 'completed', 'paused']).optional(),
     }),
});

const endChatSession = z.object({
     params: z.object({
          session_id: z.string().min(1, 'Session ID is required'),
     }),
     body: z.object({
          feedback: z
               .object({
                    rating: z.number().min(1).max(5),
                    comment: z.string().max(500).optional(),
               })
               .optional(),
     }),
});

const getPhotoRankingSuggestions = z.object({
     params: z.object({
          session_id: z.string().min(1, 'Session ID is required'),
     }),
     body: z.object({
          current_photo_id: z.string().optional(),
          rating_history: z
               .array(
                    z.object({
                         photo_id: z.string(),
                         attractiveness: z.number().min(1).max(10),
                         would_date: z.boolean(),
                         timestamp: z.string().datetime().optional(),
                    }),
               )
               .optional(),
     }),
});

const getConversationStarters = z.object({
     query: z.object({
          context: z.enum(['new_match', 'ongoing_conversation', 'first_message', 'follow_up']).optional(),
     }),
});

const getCoachingTips = z.object({
     body: z.object({
          category: z.enum(['profile_optimization', 'matching_strategy', 'conversation_skills', 'general']),
          user_stats: z
               .object({
                    total_ratings_given: z.number().optional(),
                    total_ratings_received: z.number().optional(),
                    match_count: z.number().optional(),
                    conversation_count: z.number().optional(),
                    profile_completion: z.number().min(0).max(100).optional(),
               })
               .optional(),
     }),
});

const processFeedback = z.object({
     params: z.object({
          session_id: z.string().min(1, 'Session ID is required'),
          message_id: z.string().min(1, 'Message ID is required'),
     }),
     body: z.object({
          feedback_type: z.enum(['helpful', 'not_helpful', 'inappropriate']),
          rating: z.number().min(1).max(5).optional(),
          comment: z.string().max(500).optional(),
     }),
});

const getDatingAnalysis = z.object({
     query: z.object({
          analysis_type: z.enum(['rating_patterns', 'matching_performance', 'profile_effectiveness', 'overall']).optional(),
     }),
});

export const AIChatValidation = {
     startChatSession,
     sendMessage,
     getChatHistory,
     getChatSessions,
     endChatSession,
     getPhotoRankingSuggestions,
     getConversationStarters,
     getCoachingTips,
     processFeedback,
     getDatingAnalysis,
};
