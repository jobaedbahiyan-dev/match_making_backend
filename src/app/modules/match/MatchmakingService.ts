import { Types } from 'mongoose';
import { User } from '../user/user.model';
import { PhotoFeedback } from '../photo-feedback/photo-feedback.model';
import { TasteProfile } from '../taste-profile/taste-profile.model';
import { Match } from '../match/match.model';
import AppError from '../../../errors/AppError';
import { StatusCodes } from 'http-status-codes';
import { IUser } from '../user/user.interface';

// Interfaces for matching
export interface IMatchCandidate {
     user: IUser;
     matchPercentage: number;
     matchReasons: string[];
     commonInterests: string[];
     compatibilityFactors: {
          age: number;
          location: number;
          interests: number;
          lifestyle: number;
          education: number;
          personality: number;
     };
     locationDistance?: number;
     mutualAttraction?: {
          userToCandidate: number;
          candidateToUser: number;
     };
}

export interface IMatchmakingResponse {
     message: string;
     matches: IMatchCandidate[];
     hasMatches: boolean;
     totalFound: number;
     context?: any;
}

export interface IUserAction {
     message: string;
     nextMatch?: IMatchCandidate;
     actionResult?: 'mutual_match' | 'one_way_like' | 'pass' | 'already_processed';
}

// Calculate compatibility score between two users
const calculateCompatibilityScore = async (userId: Types.ObjectId, candidateId: Types.ObjectId): Promise<{ score: number; factors: any }> => {
     const user = await User.findById(userId);
     const candidate = await User.findById(candidateId);

     if (!user || !candidate) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const factors = {
          age: 0,
          location: 0,
          interests: 0,
          lifestyle: 0,
          education: 0,
          personality: 0,
     };

     // Age compatibility (prefer similar ages with some flexibility)
     if (user.age && candidate.age) {
          const ageDiff = Math.abs(user.age - candidate.age);
          if (ageDiff <= 2) factors.age = 100;
          else if (ageDiff <= 5) factors.age = 80;
          else if (ageDiff <= 10) factors.age = 60;
          else if (ageDiff <= 15) factors.age = 40;
          else factors.age = 20;
     }

     // Location compatibility (if both have location data)
     if (user.location && candidate.location) {
          const distance = calculateDistance(user.location, candidate.location);
          if (distance <= 5) factors.location = 100;
          else if (distance <= 15) factors.location = 80;
          else if (distance <= 50) factors.location = 60;
          else if (distance <= 100) factors.location = 40;
          else factors.location = 20;
     } else {
          factors.location = 50; // Neutral score if location unknown
     }

     // Interests compatibility
     const userInterests = getAllUserInterests(user);
     const candidateInterests = getAllUserInterests(candidate);
     const commonInterests = userInterests.filter((interest) => candidateInterests.includes(interest));
     const totalUniqueInterests = new Set([...userInterests, ...candidateInterests]).size;

     if (totalUniqueInterests > 0) {
          factors.interests = (commonInterests.length / totalUniqueInterests) * 200;
          factors.interests = Math.min(factors.interests, 100);
     }

     // Lifestyle compatibility
     let lifestyleScore = 0;
     let lifestyleCount = 0;

     if (user.lifestyle && candidate.lifestyle) {
          // Compare lifestyle factors
          const lifestyleFields = ['sleepingStyle', 'weekends', 'traveling'];
          lifestyleFields.forEach((field) => {
               if (user.lifestyle![field as keyof typeof user.lifestyle] && candidate.lifestyle![field as keyof typeof candidate.lifestyle]) {
                    lifestyleCount++;
                    if (user.lifestyle![field as keyof typeof user.lifestyle] === candidate.lifestyle![field as keyof typeof candidate.lifestyle]) {
                         lifestyleScore += 100;
                    } else {
                         lifestyleScore += 30; // Partial credit for having the field filled
                    }
               }
          });
     }

     if (user.habits && candidate.habits) {
          const habitFields = ['workout', 'smokeOrDrink'];
          habitFields.forEach((field) => {
               if (user.habits![field as keyof typeof user.habits] && candidate.habits![field as keyof typeof candidate.habits]) {
                    lifestyleCount++;
                    if (user.habits![field as keyof typeof user.habits] === candidate.habits![field as keyof typeof candidate.habits]) {
                         lifestyleScore += 100;
                    } else {
                         lifestyleScore += 30;
                    }
               }
          });
     }

     factors.lifestyle = lifestyleCount > 0 ? lifestyleScore / lifestyleCount : 50;

     // Education compatibility
     if (user.eduJob?.educationLevel && candidate.eduJob?.educationLevel) {
          const educationLevels = ['High School', 'Diploma', 'Bachelors', 'Masters', 'PhD'];
          const userEduIndex = educationLevels.indexOf(user.eduJob.educationLevel);
          const candidateEduIndex = educationLevels.indexOf(candidate.eduJob.educationLevel);

          const eduDiff = Math.abs(userEduIndex - candidateEduIndex);
          if (eduDiff === 0) factors.education = 100;
          else if (eduDiff === 1) factors.education = 80;
          else if (eduDiff === 2) factors.education = 60;
          else factors.education = 40;
     }

     // Personality compatibility (based on traits)
     if (user.personalTraitsInspire && candidate.personalTraitsInspire) {
          const commonTraits = user.personalTraitsInspire.filter((trait) => candidate.personalTraitsInspire!.includes(trait));
          const totalTraits = new Set([...user.personalTraitsInspire, ...candidate.personalTraitsInspire]).size;
          factors.personality = totalTraits > 0 ? (commonTraits.length / totalTraits) * 200 : 50;
          factors.personality = Math.min(factors.personality, 100);
     }

     // Calculate weighted overall score
     const weights = {
          age: 0.2,
          location: 0.15,
          interests: 0.25,
          lifestyle: 0.2,
          education: 0.1,
          personality: 0.1,
     };

     const score = Object.keys(factors).reduce((total, key) => {
          return total + factors[key as keyof typeof factors] * weights[key as keyof typeof weights];
     }, 0);

     return { score: Math.round(score), factors };
};

// Get all interests from a user
const getAllUserInterests = (user: IUser): string[] => {
     const interests: string[] = [];

     if (user.interests) {
          const interestFields = ['hobbies', 'creativeOutlets', 'fitnessAndSports', 'entertainment', 'leisureActivities', 'musicGenres', 'healthAndWellness', 'readingAndContent'];

          interestFields.forEach((field) => {
               if (user.interests![field as keyof typeof user.interests]) {
                    interests.push(...(user.interests![field as keyof typeof user.interests] as string[]));
               }
          });
     }

     if (user.likeToMeet) {
          interests.push(...user.likeToMeet);
     }

     return interests.filter((interest) => interest && interest.trim().length > 0);
};

// Calculate distance between two locations (Haversine formula)
const calculateDistance = (location1: any, location2: any): number => {
     if (!location1?.coordinates || !location2?.coordinates) return 0;

     const [lng1, lat1] = location1.coordinates;
     const [lng2, lat2] = location2.coordinates;

     const R = 6371; // Earth's radius in kilometers
     const dLat = ((lat2 - lat1) * Math.PI) / 180;
     const dLng = ((lng2 - lng1) * Math.PI) / 180;
     const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
     const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
     const distance = R * c;

     return distance;
};

// Find potential matches for a user
const findPotentialMatches = async (
     userId: Types.ObjectId,
     options: {
          limit?: number;
          minAge?: number;
          maxAge?: number;
          maxDistance?: number;
          excludeUserIds?: string[];
          preferredGenders?: string[];
     } = {},
): Promise<IMatchCandidate[]> => {
     const { limit = 10, minAge, maxAge, maxDistance, excludeUserIds = [], preferredGenders = [] } = options;

     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     // Build match criteria
     const matchCriteria: any = {
          _id: { $ne: userId },
          isDeleted: false,
          status: 'active',
     };

     // Age filter
     if (minAge || maxAge || user.age) {
          matchCriteria.age = {};
          if (minAge) matchCriteria.age.$gte = minAge;
          if (maxAge) matchCriteria.age.$lte = maxAge;

          // Default age range based on user's age if not specified
          if (!minAge && !maxAge && user.age) {
               const ageRange = user.age < 25 ? 5 : user.age < 35 ? 8 : 10;
               matchCriteria.age.$gte = Math.max(18, user.age - ageRange);
               matchCriteria.age.$lte = user.age + ageRange;
          }
     }

     // Gender preferences
     if (preferredGenders.length > 0) {
          matchCriteria.gender = { $in: preferredGenders };
     } else if (user.likeToMeet && user.likeToMeet.length > 0) {
          // Use user's stated preferences
          const genderPreferences = user.likeToMeet.filter((pref) => ['male', 'female', 'non-binary', 'trans', 'other'].includes(pref.toLowerCase()));
          if (genderPreferences.length > 0) {
               matchCriteria.gender = { $in: genderPreferences };
          }
     }

     // Exclude already shown users
     if (excludeUserIds.length > 0) {
          matchCriteria._id.$nin = excludeUserIds.map((id) => new Types.ObjectId(id));
     }

     // Find candidates
     let candidates = await User.find(matchCriteria).limit(limit * 3); // Get more to filter by distance

     // Filter by distance if user has location
     if (user.location && maxDistance) {
          candidates = candidates.filter((candidate) => {
               if (!candidate.location) return false;
               const distance = calculateDistance(user.location, candidate.location);
               return distance <= maxDistance;
          });
     }

     // Calculate compatibility scores and create match candidates
     const matches: IMatchCandidate[] = [];

     for (const candidate of candidates) {
          if (matches.length >= limit) break;

          try {
               const compatibility = await calculateCompatibilityScore(userId, candidate._id);
               const distance = user.location && candidate.location ? calculateDistance(user.location, candidate.location) : undefined;

               // Get mutual attraction scores if available
               const userToCandidate = await PhotoFeedback.findOne({
                    viewer_id: userId,
                    candidate_id: candidate._id,
               });

               const candidateToUser = await PhotoFeedback.findOne({
                    viewer_id: candidate._id,
                    candidate_id: userId,
               });

               const mutualAttraction = {
                    userToCandidate: userToCandidate?.attractiveness || 0,
                    candidateToUser: candidateToUser?.attractiveness || 0,
               };

               // Generate match reasons
               const matchReasons = generateMatchReasons(user, candidate, compatibility.factors);
               const commonInterests = getAllUserInterests(user).filter((interest) => getAllUserInterests(candidate).includes(interest));

               matches.push({
                    user: candidate,
                    matchPercentage: compatibility.score,
                    matchReasons,
                    commonInterests,
                    compatibilityFactors: compatibility.factors,
                    locationDistance: distance,
                    mutualAttraction,
               });
          } catch (error) {
               console.error(`Error calculating compatibility for user ${candidate._id}:`, error);
               continue;
          }
     }

     // Sort by compatibility score
     matches.sort((a, b) => b.matchPercentage - a.matchPercentage);

     return matches.slice(0, limit);
};

// Generate human-readable match reasons
const generateMatchReasons = (user: IUser, candidate: IUser, factors: any): string[] => {
     const reasons: string[] = [];

     // Age compatibility
     if (factors.age > 70) {
          const ageDiff = Math.abs((user.age || 0) - (candidate.age || 0));
          if (ageDiff <= 2) {
               reasons.push("You're very close in age");
          } else if (ageDiff <= 5) {
               reasons.push("You're in a similar age range");
          }
     }

     // Location
     if (factors.location > 60 && user.location && candidate.location) {
          const distance = calculateDistance(user.location, candidate.location);
          if (distance <= 5) {
               reasons.push("You're very close geographically");
          } else if (distance <= 15) {
               reasons.push("You're in the same area");
          } else if (distance <= 50) {
               reasons.push("You're within reasonable distance");
          }
     }

     // Interests
     if (factors.interests > 50) {
          const commonInterests = getAllUserInterests(user).filter((interest) => getAllUserInterests(candidate).includes(interest));
          if (commonInterests.length > 0) {
               if (commonInterests.length === 1) {
                    reasons.push(`You both enjoy ${commonInterests[0]}`);
               } else if (commonInterests.length === 2) {
                    reasons.push(`You both enjoy ${commonInterests.join(' and ')}`);
               } else {
                    reasons.push(`You share ${commonInterests.length} common interests`);
               }
          }
     }

     // Lifestyle
     if (factors.lifestyle > 60) {
          if (user.lifestyle?.weekends === candidate.lifestyle?.weekends) {
               reasons.push(`You both prefer ${user.lifestyle?.weekends} weekends`);
          }
          if (user.habits?.workout === candidate.habits?.workout) {
               reasons.push(`You both have similar fitness habits`);
          }
     }

     // Education
     if (factors.education > 70 && user.eduJob?.educationLevel === candidate.eduJob?.educationLevel) {
          reasons.push(`You both have ${user.eduJob?.educationLevel} education`);
     }

     // Personality traits
     if (factors.personality > 50) {
          const commonTraits = (user.personalTraitsInspire || []).filter((trait) => (candidate.personalTraitsInspire || []).includes(trait));
          if (commonTraits.length > 0) {
               reasons.push(`You both value ${commonTraits[0]} in others`);
          }
     }

     // Default reasons if no specific matches
     if (reasons.length === 0) {
          reasons.push('You have compatible profiles');
          reasons.push('Similar relationship goals');
     }

     return reasons.slice(0, 4); // Limit to top 4 reasons
};

// Extract keywords from user message for preference learning
const extractKeywords = (message: string): string[] => {
     const keywords: string[] = [];
     const lowerMessage = message.toLowerCase();

     // Interest keywords
     const interestKeywords = {
          fitness: ['fitness', 'gym', 'workout', 'exercise', 'sports', 'running', 'yoga'],
          travel: ['travel', 'traveling', 'trip', 'vacation', 'adventure', 'explore'],
          music: ['music', 'concert', 'band', 'song', 'musician', 'instrument'],
          food: ['food', 'cooking', 'restaurant', 'chef', 'cuisine', 'dinner'],
          art: ['art', 'creative', 'painting', 'photography', 'design', 'artistic'],
          outdoors: ['outdoors', 'hiking', 'nature', 'camping', 'outdoor', 'park'],
          reading: ['reading', 'books', 'literature', 'novel', 'author', 'bookworm'],
          movies: ['movies', 'film', 'cinema', 'netflix', 'watch', 'series'],
     };

     // Age preferences
     const ageKeywords = ['young', 'older', 'mature', 'age', 'years old'];

     // Location preferences
     const locationKeywords = ['close', 'nearby', 'distance', 'local', 'far', 'area'];

     Object.entries(interestKeywords).forEach(([category, words]) => {
          if (words.some((word) => lowerMessage.includes(word))) {
               keywords.push(category);
          }
     });

     if (ageKeywords.some((word) => lowerMessage.includes(word))) {
          keywords.push('age_preference');
     }

     if (locationKeywords.some((word) => lowerMessage.includes(word))) {
          keywords.push('location_preference');
     }

     return keywords;
};

// Generate matchmaking response with AI personality
const generateMatchmakingResponse = async (userId: Types.ObjectId, userMessage: string, context: any = {}): Promise<IMatchmakingResponse> => {
     const user = await User.findById(userId);
     if (!user) {
          throw new AppError(StatusCodes.NOT_FOUND, 'User not found');
     }

     const lowerMessage = userMessage.toLowerCase();
     const keywords = extractKeywords(userMessage);

     // Determine search preferences based on message and context
     const searchOptions: any = {
          limit: 5,
          excludeUserIds: context.shownUsers || [],
     };

     // Parse age preferences from message
     if (lowerMessage.includes('young') || lowerMessage.includes('age')) {
          const ageMatch = userMessage.match(/(\d+)/);
          if (ageMatch) {
               const mentionedAge = parseInt(ageMatch[1]);
               if (mentionedAge >= 18 && mentionedAge <= 80) {
                    searchOptions.minAge = mentionedAge - 3;
                    searchOptions.maxAge = mentionedAge + 3;
               }
          }
     }

     // Parse distance preferences
     if (lowerMessage.includes('close') || lowerMessage.includes('nearby')) {
          searchOptions.maxDistance = 25; // 25km radius
     } else if (lowerMessage.includes('distance')) {
          searchOptions.maxDistance = 50; // 50km radius
     }

     // Parse gender preferences
     if (lowerMessage.includes('men') || lowerMessage.includes('guy') || lowerMessage.includes('male')) {
          searchOptions.preferredGenders = ['male'];
     } else if (lowerMessage.includes('women') || lowerMessage.includes('girl') || lowerMessage.includes('female')) {
          searchOptions.preferredGenders = ['female'];
     }

     // Find matches
     const matches = await findPotentialMatches(userId, searchOptions);

     // Generate response message
     let responseMessage = '';

     if (matches.length === 0) {
          responseMessage = `I couldn't find any matches right now with those preferences. Let me expand the search criteria or try again later. Would you like me to:

1. Look in a wider area
2. Adjust age preferences  
3. Show you profiles to rate (this helps me learn your type!)

The more photos you rate, the better I get at finding your perfect match!`;

          return {
               message: responseMessage,
               matches: [],
               hasMatches: false,
               totalFound: 0,
               context,
          };
     }

     // Generate personalized message for the first match
     const topMatch = matches[0];
     const matchUser = topMatch.user;

     if (userMessage === '') {
          // Initial greeting
          responseMessage = `Hi ${user.firstName}! I've found some amazing potential matches for you. Let me introduce you to someone special...`;
     } else if (keywords.length > 0) {
          responseMessage = `Perfect! Based on what you mentioned about ${keywords.join(' and ')}, I found someone who might be a great fit.`;
     } else {
          responseMessage = `I found someone who could be perfect for you!`;
     }

     responseMessage += `

**${matchUser.firstName}, ${matchUser.age}**
${topMatch.locationDistance ? `📍 ${topMatch.locationDistance.toFixed(1)}km away` : ''}

**Match Score:** ${topMatch.matchPercentage}%

**Why this could work:**
${topMatch.matchReasons
     .slice(0, 3)
     .map((reason) => `• ${reason}`)
     .join('\n')}

${topMatch.commonInterests.length > 0 ? `**Common interests:** ${topMatch.commonInterests.slice(0, 3).join(', ')}` : ''}

What do you think about ${matchUser.firstName}?`;

     return {
          message: responseMessage,
          matches,
          hasMatches: true,
          totalFound: matches.length,
          context,
     };
};

// Handle user actions (interest/pass)
const handleUserAction = async (userId: Types.ObjectId, action: 'interest' | 'pass', targetUserId: string, sessionId: string): Promise<IUserAction> => {
     // Check if action already exists
     const existingMatch = await Match.findOne({
          $or: [
               { user_a: userId, user_b: new Types.ObjectId(targetUserId) },
               { user_a: new Types.ObjectId(targetUserId), user_b: userId },
          ],
     });

     if (existingMatch) {
          return {
               message: "You've already made a decision about this person.",
               actionResult: 'already_processed',
          };
     }

     let responseMessage = '';
     let actionResult: 'mutual_match' | 'one_way_like' | 'pass' | 'already_processed' = 'pass';

     if (action === 'interest') {
          // Create or update match record
          const newMatch = new Match({
               user_a: userId,
               user_b: new Types.ObjectId(targetUserId),
               status: 'user_a_likes',
               matched_at: new Date(),
               session_context: { session_id: sessionId },
          });

          // Check if target user already liked this user
          const reverseMatch = await Match.findOne({
               user_a: new Types.ObjectId(targetUserId),
               user_b: userId,
               status: 'user_a_likes',
          });

          if (reverseMatch) {
               // Mutual match!
               newMatch.status = 'mutual_like';
               reverseMatch.status = 'mutual_like';
               await reverseMatch.save();
               actionResult = 'mutual_match';

               const targetUser = await User.findById(targetUserId);
               responseMessage = `🎉 It's a mutual match with ${targetUser?.firstName}! They're interested in you too. You can now start chatting with them.

Ready to see your next potential match?`;
          } else {
               actionResult = 'one_way_like';
               responseMessage = `Great choice! I've noted your interest. If they're interested too, you'll be notified about the mutual match.

Let me show you another potential match...`;
          }

          await newMatch.save();
     } else if (action === 'pass') {
          // Create pass record
          const passMatch = new Match({
               user_a: userId,
               user_b: new Types.ObjectId(targetUserId),
               status: 'user_a_passes',
               matched_at: new Date(),
               session_context: { session_id: sessionId },
          });

          await passMatch.save();

          responseMessage = `No problem! Not everyone is a perfect match. Let me find someone else who might be more your type...`;
          actionResult = 'pass';
     }

     // Get next match
     const nextMatchOptions = {
          limit: 1,
          excludeUserIds: [targetUserId], // Exclude the user we just acted on
     };

     const nextMatches = await findPotentialMatches(userId, nextMatchOptions);
     const nextMatch = nextMatches.length > 0 ? nextMatches[0] : undefined;

     return {
          message: responseMessage,
          nextMatch,
          actionResult,
     };
};

// Get user's match statistics
const getMatchStatistics = async (userId: Types.ObjectId) => {
     const totalLikes = await Match.countDocuments({
          user_a: userId,
          status: { $in: ['user_a_likes', 'mutual_like'] },
     });

     const totalPasses = await Match.countDocuments({
          user_a: userId,
          status: 'user_a_passes',
     });

     const mutualMatches = await Match.countDocuments({
          $or: [
               { user_a: userId, status: 'mutual_like' },
               { user_b: userId, status: 'mutual_like' },
          ],
     });

     const receivedLikes = await Match.countDocuments({
          user_b: userId,
          status: { $in: ['user_a_likes', 'mutual_like'] },
     });

     return {
          totalLikes,
          totalPasses,
          mutualMatches,
          receivedLikes,
          selectivityRate: totalLikes + totalPasses > 0 ? (totalLikes / (totalLikes + totalPasses)) * 100 : 0,
          matchSuccessRate: totalLikes > 0 ? (mutualMatches / totalLikes) * 100 : 0,
     };
};

export const MatchmakingService = {
     findPotentialMatches,
     calculateCompatibilityScore,
     generateMatchmakingResponse,
     handleUserAction,
     extractKeywords,
     getMatchStatistics,
     calculateDistance,
     getAllUserInterests,
};
