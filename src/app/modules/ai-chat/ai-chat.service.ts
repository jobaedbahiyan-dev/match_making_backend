import { Types } from 'mongoose';
import { User } from '../user/user.model';
import AppError from '../../../errors/AppError';
import { StatusCodes } from 'http-status-codes';
import { ChatMessage, ChatSession, MatchAction } from './ai-chat.model';

// Get current match suggestion for user
const getCurrentMatch = async (
  userId: Types.ObjectId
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

  // Get or create active session
  let session = await ChatSession.findOne({
    user_id: userId,
    status: 'active'
  });

  if (!session) {
    session = await ChatSession.create({
      user_id: userId,
      shown_users: [],
      user_preferences: '',
      status: 'active'
    });
  }

  let currentMatch = null;
  let message = '';

  // Check if there's already a current match in session
  if (session.current_match_user_id) {
    const matchUser = await User.findById(session.current_match_user_id);
    if (matchUser) {
      // Calculate match score for existing current match
      const matchData = calculateMatchScore(user, matchUser, session.user_preferences);
      currentMatch = {
        user: matchUser,
        matchScore: matchData.score,
        commonInterests: matchData.commonInterests,
        reasons: matchData.reasons,
        distance: matchData.distance
      };
      message = `Here's your current match: ${matchUser.firstName}, ${matchUser.age}. You both share ${matchData.commonInterests.slice(0, 2).join(' and ')}.`;
    } else {
      // Current match user doesn't exist anymore, find new one
      session.current_match_user_id = null;
      await session.save();
    }
  }

  // If no current match, find a new one
  if (!currentMatch) {
    currentMatch = await findBestMatch(userId, session);

    if (currentMatch) {
      // Update session with new current match
      session.current_match_user_id = currentMatch.user._id;
      await session.save();
      message = `I found someone special for you! Meet ${currentMatch.user.firstName}, ${currentMatch.user.age}. You both share ${currentMatch.commonInterests.slice(0, 2).join(' and ')}.`;
    } else {
      // Clear current match if no matches available
      session.current_match_user_id = null;
      await session.save();
      message = getNoMatchFoundMessage(user);
    }
  }

  // Check if there are more potential matches
  const hasMoreMatches = await checkForMoreMatches(userId, session);

  return {
    currentMatch,
    hasMoreMatches,
    sessionId: session._id.toString(),
    message
  };
};

const getMatchmaking = async (
  userId: Types.ObjectId,
  userMessage?: string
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

  // Get or create active session
  let session = await ChatSession.findOne({
    user_id: userId,
    status: 'active'
  });

  if (!session) {
    session = await ChatSession.create({
      user_id: userId,
      shown_users: [],
      user_preferences: userMessage || '',
      status: 'active'
    });
  } else if (userMessage) {
    // Update preferences if user provides new input
    session.user_preferences = userMessage;
    await session.save();
  }

  // Generate greeting based on time of day
  const greeting = generateGreeting(user.firstName || 'there');

  // Find a match
  const match = await findBestMatch(userId, session);

  // Save AI message to database
  await ChatMessage.create({
    session_id: session._id,
    user_id: userId,
    message: match ?
      `${greeting}\n\nI found someone special for you! Meet ${match.user.firstName}, ${match.user.age}. You both share ${match.commonInterests.slice(0, 2).join(' and ')}. What do you think?` :
      `${greeting}\n\n${getNoMatchFoundMessage(user)}`,
    message_type: 'ai',
    match_data: match ? {
      user_id: match.user._id,
      user_name: match.user.firstName,
      user_age: match.user.age,
      match_score: match.matchScore,
      common_interests: match.commonInterests,
      distance: match.distance
    } : undefined
  });

  // Update session with current match
  if (match) {
    session.current_match_user_id = match.user._id;
    await session.save();
  } else {
    // Clear current match if no matches available
    session.current_match_user_id = null;
    await session.save();
  }

  // Check if there are more potential matches
  const hasMoreMatches = await checkForMoreMatches(userId, session);

  return {
    greeting: match ?
      `${greeting}\n\nI found someone special for you! Meet ${match.user.firstName}, ${match.user.age}. You both share ${match.commonInterests.slice(0, 2).join(' and ')}. What do you think?` :
      `${greeting}\n\n${getNoMatchFoundMessage(user)}`,
    currentMatch: match,
    hasMoreMatches,
    sessionId: session._id.toString()
  };
};

// Handle pass or interest action
const handleAction = async (
  userId: Types.ObjectId,
  action: 'pass' | 'interest',
  targetUserId: string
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
    status: 'active'
  });

  if (!session) {
    throw new AppError(StatusCodes.NOT_FOUND, 'No active session found');
  }

  // Save the action
  await MatchAction.findOneAndUpdate(
    { user_id: userId, target_user_id: new Types.ObjectId(targetUserId) },
    {
      user_id: userId,
      target_user_id: new Types.ObjectId(targetUserId),
      action,
      session_id: session._id
    },
    { upsert: true, new: true }
  );

  // Add to shown users
  if (!session.shown_users.includes(new Types.ObjectId(targetUserId))) {
    session.shown_users.push(new Types.ObjectId(targetUserId));
    await session.save();
  }

  let responseMessage = '';
  if (action === 'interest') {
    // Check if it's a mutual match
    const mutualAction = await MatchAction.findOne({
      user_id: new Types.ObjectId(targetUserId),
      target_user_id: userId,
      action: 'interest'
    });

    if (mutualAction) {
      const targetUser = await User.findById(targetUserId);
      responseMessage = `It's a match! ${targetUser?.firstName} is also interested in you. You can now start chatting!`;
    } else {
      responseMessage = 'Great choice! I\'ve noted your interest. Let me find you another match.';
    }
  } else {
    responseMessage = 'No worries! Let me find someone else for you.';
  }

  // Find next match
  const nextMatch = await findBestMatch(userId, session);

  if (nextMatch) {
    responseMessage += `\n\nHere's another match: ${nextMatch.user.firstName}, ${nextMatch.user.age}. You both enjoy ${nextMatch.commonInterests.slice(0, 2).join(' and ')}.`;

    // Update session with new current match
    session.current_match_user_id = nextMatch.user._id;
    await session.save();
  } else {
    responseMessage += '\n\nI\'m looking for more matches for you. Tell me more about your preferences to help me find better matches.';
    // Clear current match if no more matches
    session.current_match_user_id = null;
    await session.save();
  }

  // Save AI response
  await ChatMessage.create({
    session_id: session._id,
    user_id: userId,
    message: responseMessage,
    message_type: 'ai',
    match_data: nextMatch ? {
      user_id: nextMatch.user._id,
      user_name: nextMatch.user.firstName,
      user_age: nextMatch.user.age,
      match_score: nextMatch.matchScore,
      common_interests: nextMatch.commonInterests,
      distance: nextMatch.distance
    } : undefined
  });

  const hasMoreMatches = await checkForMoreMatches(userId, session);

  return {
    message: responseMessage,
    nextMatch,
    hasMoreMatches
  };
};

// Find best match for user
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
    status: 'active'
  };

  // Filter by likeToMeet preferences
  if (user.likeToMeet && user.likeToMeet.length > 0) {
    matchQuery.gender = { $in: user.likeToMeet };
  }

  // Filter by age range (simple: ±5 years)
  if (user.age) {
    matchQuery.age = {
      $gte: Math.max(18, user.age - 5),
      $lte: user.age + 5
    };
  }

  // Find potential matches
  const potentialMatches = await User.find(matchQuery).limit(20);

  if (potentialMatches.length === 0) return null;

  // Calculate match scores
  const scoredMatches = potentialMatches.map(match => {
    const score = calculateMatchScore(user, match, session.user_preferences);
    return {
      user: match,
      matchScore: score.score,
      commonInterests: score.commonInterests,
      reasons: score.reasons,
      distance: score.distance
    };
  });

  // Sort by score and return best match
  scoredMatches.sort((a, b) => b.matchScore - a.matchScore);
  return scoredMatches[0] || null;
};

// Calculate match compatibility score
const calculateMatchScore = (user: any, candidate: any, preferences: string = '') => {
  let score = 0;
  const commonInterests: string[] = [];
  const reasons: string[] = [];
  let distance = 0;

  // Age compatibility (max 20 points)
  const ageDiff = Math.abs((user.age || 25) - (candidate.age || 25));
  const ageScore = Math.max(0, 20 - ageDiff * 2);
  score += ageScore;
  if (ageDiff <= 3) reasons.push('Similar age');

  // Interests matching (max 30 points)
  const userInterests = [
    ...(user.interests?.hobbies || []),
    ...(user.interests?.entertainment || []),
    ...(user.interests?.fitnessAndSports || [])
  ];
  const candidateInterests = [
    ...(candidate.interests?.hobbies || []),
    ...(candidate.interests?.entertainment || []),
    ...(candidate.interests?.fitnessAndSports || [])
  ];

  userInterests.forEach(interest => {
    if (candidateInterests.includes(interest)) {
      commonInterests.push(interest);
      score += 5;
    }
  });

  if (commonInterests.length > 0) {
    reasons.push(`Shared interests in ${commonInterests.slice(0, 2).join(' and ')}`);
  }

  // Education level compatibility (max 15 points)
  if (user.eduJob?.educationLevel && candidate.eduJob?.educationLevel) {
    const educationLevels = ["High School", "Diploma", "Bachelors", "Masters", "PhD"];
    const userEduIndex = educationLevels.indexOf(user.eduJob.educationLevel);
    const candidateEduIndex = educationLevels.indexOf(candidate.eduJob.educationLevel);

    if (Math.abs(userEduIndex - candidateEduIndex) <= 1) {
      score += 15;
      reasons.push('Compatible education level');
    }
  }

  // Lifestyle compatibility (max 15 points)
  let lifestyleMatches = 0;
  if (user.lifestyle?.weekends && candidate.lifestyle?.weekends &&
    user.lifestyle.weekends === candidate.lifestyle.weekends) {
    lifestyleMatches += 5;
  }
  if (user.habits?.workout && candidate.habits?.workout &&
    user.habits.workout === candidate.habits.workout) {
    lifestyleMatches += 5;
  }
  if (user.lifestyle?.traveling && candidate.lifestyle?.traveling &&
    user.lifestyle.traveling === candidate.lifestyle.traveling) {
    lifestyleMatches += 5;
  }

  score += lifestyleMatches;
  if (lifestyleMatches >= 10) {
    reasons.push('Similar lifestyle preferences');
  }

  // Location proximity (max 10 points) - if both have location
  if (user.location && candidate.location &&
    user.location.coordinates && candidate.location.coordinates) {
    distance = calculateDistance(
      user.location.coordinates[1], user.location.coordinates[0],
      candidate.location.coordinates[1], candidate.location.coordinates[0]
    );

    if (distance <= 10) {
      score += 10;
      reasons.push('Lives nearby');
    } else if (distance <= 50) {
      score += 5;
    }
  }

  // User preferences text matching (max 10 points)
  if (preferences) {
    const prefKeywords = preferences.toLowerCase().split(/\s+/);
    const candidateText = [
      candidate.aboutMe || '',
      ...(candidate.interests?.hobbies || []),
      candidate.eduJob?.jobTitle || '',
      candidate.religion || ''
    ].join(' ').toLowerCase();

    let prefMatches = 0;
    prefKeywords.forEach(keyword => {
      if (keyword.length > 2 && candidateText.includes(keyword)) {
        prefMatches += 2;
      }
    });

    score += Math.min(prefMatches, 10);
    if (prefMatches >= 4) {
      reasons.push('Matches your preferences');
    }
  }

  // Ensure score is between 0-100
  score = Math.min(Math.max(score, 0), 100);

  return {
    score: Math.round(score),
    commonInterests,
    reasons,
    distance: Math.round(distance * 10) / 10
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
    status: 'active'
  };

  if (user.likeToMeet && user.likeToMeet.length > 0) {
    matchQuery.gender = { $in: user.likeToMeet };
  }

  const count = await User.countDocuments(matchQuery);
  return count > 0;
};

// Generate time-based greeting
const generateGreeting = (firstName: string): string => {
  const hour = new Date().getHours();
  let timeGreeting = '';

  if (hour < 12) {
    timeGreeting = 'Good morning';
  } else if (hour < 17) {
    timeGreeting = 'Good afternoon';
  } else {
    timeGreeting = 'Good evening';
  }

  return `${timeGreeting} ${firstName}! I'm your AI matchmaker. How can I assist you today?`;
};

// Handle quick questions
const handleQuickQuestions = async (message: string, id: string): Promise<string | null> => {

  const user = await User.findById(id)
  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, 'User not found')
  }
  const lowerMessage = message.toLowerCase();

  // Love compatibility questions
  if (lowerMessage.includes('love compatibility') || lowerMessage.includes('compatibility')) {
    return await getLoveCompatibilityAdvice(user);
  }

  // Date idea questions
  if ((lowerMessage.includes('date idea') || lowerMessage.includes('romantic date')) ||
    (lowerMessage.includes('date') && lowerMessage.includes('idea'))) {
    return getDateIdeaBasedOnUser(user);
  }

  // Profile tips
  if (lowerMessage.includes('profile tip') || lowerMessage.includes('improve profile')) {
    return getProfileTips(user);
  }

  // Conversation starters
  if (lowerMessage.includes('conversation starter') ||
    (lowerMessage.includes('what to say') || lowerMessage.includes('first message'))) {
    return getConversationStarterTips(user);
  }

  // Attraction tips
  if (lowerMessage.includes('more attractive') || lowerMessage.includes('attraction tip')) {
    return getAttractionTips(user);
  }

  // Relationship advice
  if (lowerMessage.includes('relationship advice') || lowerMessage.includes('dating advice')) {
    return getRelationshipAdvice(user);
  }

  // Confidence boost
  if (lowerMessage.includes('confidence') || lowerMessage.includes('nervous') ||
    lowerMessage.includes('shy')) {
    return getConfidenceBoost(user);
  }

  // Red flags
  if (lowerMessage.includes('red flag') || lowerMessage.includes('warning sign')) {
    return getRedFlagAdvice();
  }

  // First date tips
  if (lowerMessage.includes('first date') && lowerMessage.includes('tip')) {
    return getFirstDateTips();
  }

  // Why no matches
  if (lowerMessage.includes('no match') || lowerMessage.includes('not getting match')) {
    return getNoMatchesAdvice(user);
  }

  return null; // Not a quick question
};

// Get love compatibility advice
const getLoveCompatibilityAdvice = async (user: any): Promise<string> => {
  const compatibilityFactors = [];
  let score = 0;

  // Analyze user's profile for compatibility factors
  if (user.interests?.hobbies?.length > 0) {
    compatibilityFactors.push(`Your hobbies (${user.interests.hobbies.slice(0, 2).join(', ')}) show you're interesting`);
    score += 20;
  }

  if (user.eduJob?.educationLevel) {
    compatibilityFactors.push(`Your education level shows intellectual compatibility`);
    score += 15;
  }

  if (user.lifestyle?.weekends) {
    compatibilityFactors.push(`Your weekend style helps match lifestyle preferences`);
    score += 10;
  }

  if (user.aboutMe && user.aboutMe.length > 50) {
    compatibilityFactors.push(`Your detailed bio helps others understand you better`);
    score += 15;
  }

  if (user.image && user.image.length >= 3) {
    compatibilityFactors.push(`Multiple photos show different sides of your personality`);
    score += 20;
  }

  const compatibilityLevel = score >= 60 ? 'High' : score >= 40 ? 'Good' : 'Needs Improvement';

  return `💕 **Your Love Compatibility Score: ${score}/80 (${compatibilityLevel})**

**What makes you compatible:**
${compatibilityFactors.map(factor => `• ${factor}`).join('\n')}

**Tips to improve compatibility:**
${score < 60 ? '• Add more photos showing your personality\n• Complete your bio with more details\n• Add more interests and hobbies' : '• You\'re doing great! Keep being authentic\n• Engage more with matches\n• Be open to different types of people'}

Remember, true compatibility comes from shared values and genuine connection! 💫`;
};

// Get date ideas based on user profile
const getDateIdeaBasedOnUser = (user: any): string => {
  const interests = [
    ...(user.interests?.hobbies || []),
    ...(user.interests?.entertainment || []),
    ...(user.interests?.fitnessAndSports || [])
  ];

  let dateIdeas = [];

  // Personalized based on interests
  if (interests.includes('travel') || interests.includes('adventure')) {
    dateIdeas.push('🗺️ **Adventure Date**: Visit a local hiking trail or explore a new neighborhood together');
  }

  if (interests.includes('music') || interests.includes('concerts')) {
    dateIdeas.push('🎵 **Music Date**: Live music venue, jazz bar, or even a fun karaoke night');
  }

  if (interests.includes('cooking') || interests.includes('food')) {
    dateIdeas.push('🍳 **Culinary Date**: Cooking class together or food market tour');
  }

  if (interests.includes('art') || interests.includes('photography')) {
    dateIdeas.push('🎨 **Creative Date**: Art gallery, photography walk, or pottery class');
  }

  if (interests.includes('fitness') || interests.includes('sports')) {
    dateIdeas.push('🏃 **Active Date**: Mini golf, bowling, or a fun dance class');
  }

  // Default romantic ideas if no specific interests
  if (dateIdeas.length === 0) {
    dateIdeas = [
      '☕ **Coffee Date**: Cozy café with board games or books',
      '🌅 **Sunset Date**: Beach or rooftop view with light snacks',
      '🎬 **Movie & Dinner**: Classic but choose a film you both want to see'
    ];
  }

  // Add some universal backup ideas
  dateIdeas.push('📚 **Bookstore Date**: Browse together, then discuss over coffee');
  dateIdeas.push('🌳 **Park Picnic**: Simple, relaxed, and great for conversation');

  return `🌹 **Perfect Date Ideas for You:**

${dateIdeas.slice(0, 4).join('\n\n')}

**Pro tip:** The best dates are where you can talk and get to know each other. Keep it light and fun! ✨`;
};

// Get profile improvement tips
const getProfileTips = (user: any): string => {
  const tips = [];

  if (!user.image || user.image.length < 3) {
    tips.push('📸 Add 4-6 high-quality photos showing different aspects of your life');
  }

  if (!user.aboutMe || user.aboutMe.length < 50) {
    tips.push('✍️ Write a more detailed bio (aim for 2-3 sentences about your interests)');
  }

  if (!user.interests || Object.keys(user.interests).length < 2) {
    tips.push('🎯 Add more interests and hobbies to help others connect with you');
  }

  if (!user.eduJob?.jobTitle) {
    tips.push('💼 Add your profession - it helps with conversation starters');
  }

  if (tips.length === 0) {
    return `✅ **Your profile looks great!** 

Keep these tips in mind:
• Update photos regularly (every 3-4 months)
• Keep your bio fresh and authentic
• Be honest about your interests
• Show your personality through your photos

A complete, authentic profile gets 3x more matches! 🚀`;
  }

  return `🔧 **Profile Improvement Tips:**

${tips.join('\n')}

**Remember:** Authenticity attracts the right people! Show your true self. 💫`;
};

// Get conversation starter tips
const getConversationStarterTips = (user: any): string => {
  return `💬 **Great Conversation Starters:**

**Based on profiles:**
• "I noticed we both love [shared interest]. How did you get into that?"
• "Your photo at [location] looks amazing! What's the story behind it?"
• "I see you're into [hobby]. Any recommendations for a beginner?"

**Universal starters:**
• "What's been the highlight of your week so far?"
• "If you could travel anywhere right now, where would you go?"
• "What's your idea of a perfect weekend?"

**Pro tips:**
✅ Ask open-ended questions
✅ Reference something specific from their profile
✅ Share something about yourself too
❌ Avoid generic "hey" or "how are you"

Good conversation flows both ways! 🌊`;
};

// Get attraction tips
const getAttractionTips = (user: any): string => {
  return `✨ **Attraction Tips That Actually Work:**

**Photo Tips:**
• Genuine smile (most important!)
• Good lighting (natural light is best)
• Show your hobbies and lifestyle
• Include at least one full-body photo

**Profile Tips:**
• Be authentic, not perfect
• Show confidence, not arrogance
• Mention specific interests, not generic ones
• Use humor if it comes naturally

**Messaging Tips:**
• Be genuinely interested in them
• Ask thoughtful questions
• Show your personality
• Respond thoughtfully, not instantly always

**Remember:** Confidence is attractive, but kindness is magnetic! The right person will appreciate the real you. 💖`;
};

// Get relationship advice
const getRelationshipAdvice = (user: any): string => {
  return `💕 **Dating & Relationship Wisdom:**

**Early Dating:**
• Take it slow - good things develop naturally
• Be yourself from day one
• Pay attention to how they treat others
• Trust your gut feelings

**Building Connection:**
• Listen actively, don't just wait to speak
• Share experiences together
• Be vulnerable gradually
• Maintain your own life and interests

**Green Flags to Look For:**
✅ Consistent communication
✅ Respect for your boundaries
✅ Similar values and life goals
✅ Makes effort to understand you

**Remember:** The right relationship should feel easy and natural, not like constant work. You deserve someone who chooses you every day! 🌟`;
};

// Get confidence boost
const getConfidenceBoost = (user: any): string => {
  const positives = [];

  if (user.interests?.hobbies?.length > 0) {
    positives.push(`You have interesting hobbies like ${user.interests.hobbies[0]}`);
  }

  if (user.eduJob?.educationLevel) {
    positives.push('You\'re educated and ambitious');
  }

  if (user.aboutMe) {
    positives.push('You took time to write about yourself');
  }

  return `💪 **Confidence Boost for ${user.firstName}:**

**Remember these truths about you:**
${positives.length > 0 ? positives.map(p => `• ${p}`).join('\n') : '• You\'re taking steps to find love - that takes courage!'}
• You deserve genuine love and connection
• The right person will appreciate your authentic self
• Every conversation is practice, not pressure

**Confidence Building Tips:**
🔸 Focus on what you bring to a relationship
🔸 Remember past successes and compliments
🔸 Practice self-care and do things you enjoy
🔸 Surround yourself with supportive people

You're worthy of love exactly as you are! Dating is about finding someone who sees your value. 🌟`;
};

// Get red flag advice
const getRedFlagAdvice = (): string => {
  return `🚩 **Important Red Flags to Watch For:**

**Early Warning Signs:**
• Pushes for personal info or meetings too quickly
• Inconsistent stories or evasive about basic questions
• Only available at odd hours (might be in another relationship)
• Asks for money, gifts, or personal favors early on

**Communication Red Flags:**
• Only wants to text, avoids calls or video chats
• Gets angry or manipulative when you set boundaries
• Love-bombs (excessive compliments/promises too early)
• Makes you feel like you're "walking on eggshells"

**Dating Red Flags:**
• Rude to service staff or others
• Talks negatively about all their exes
• Pressures you physically or emotionally
• Tries to isolate you from friends/family

**Trust your instincts!** If something feels off, it probably is. You deserve respect and kindness from day one. 💖`;
};

// Get first date tips
const getFirstDateTips = (): string => {
  return `🥂 **First Date Success Tips:**

**Before the Date:**
• Choose a public place for safety
• Pick something that allows conversation
• Dress comfortably but appropriately
• Arrive on time (not too early, not late)

**During the Date:**
• Put your phone away
• Ask open-ended questions
• Listen actively and show genuine interest
• Share appropriately about yourself
• Be present in the moment

**Topics to Explore:**
✅ Travel experiences and dreams
✅ Hobbies and passions
✅ Family and friends (generally)
✅ Fun life experiences

**Topics to Avoid:**
❌ Ex relationships in detail
❌ Heavy personal problems
❌ Money or financial issues
❌ Future relationship expectations

**Remember:** First dates are about seeing if there's mutual interest and compatibility. Have fun and be yourself! ✨`;
};

// Get advice for users not getting matches
const getNoMatchesAdvice = (user: any): string => {
  const suggestions = [];

  if (!user.image || user.image.length < 3) {
    suggestions.push('Add more high-quality photos (aim for 4-6)');
  }

  if (!user.aboutMe || user.aboutMe.length < 30) {
    suggestions.push('Write a more engaging bio that shows your personality');
  }

  if (!user.likeToMeet || user.likeToMeet.length === 0) {
    suggestions.push('Make sure your preferences aren\'t too restrictive');
  }

  return `🎯 **Why You Might Not Be Getting Matches:**

**Common Issues:**
${suggestions.length > 0 ? suggestions.map(s => `• ${s}`).join('\n') : '• Your profile might need small adjustments'}
• Photos might not be showing your best self
• Bio might be too short or generic
• Preferences might be too narrow

**Quick Fixes:**
✅ Use recent, clear photos with good lighting
✅ Show variety - face shots, full body, doing activities
✅ Write a bio that gives conversation starters
✅ Be active on the app - engagement matters
✅ Consider expanding your age or distance range

**Pro Tip:** Quality over quantity! It's better to get fewer matches with people genuinely interested in you. Stay patient and authentic! 💫`;
};

// Get list of quick questions for frontend
const getQuickQuestions = (): string[] => {
  return [
    "What's my love compatibility?",
    "Give me a romantic date idea!",
    "How can I improve my profile?",
    "What are good conversation starters?",
    "How to be more attractive?",
    "Give me dating advice",
    "I'm feeling nervous about dating",
    "What are dating red flags?",
    "First date tips please",
    "Why am I not getting matches?"
  ];
};

// Generate no match found message with personalized suggestions
const getNoMatchFoundMessage = (user: any): string => {
  const suggestions = [];
  const firstName = user.firstName || 'there';

  // Analyze user profile to give specific suggestions
  if (!user.image || user.image.length < 3) {
    suggestions.push('adding more photos to your profile');
  }

  if (!user.aboutMe || user.aboutMe.length < 30) {
    suggestions.push('writing a more detailed bio');
  }

  if (user.likeToMeet && user.likeToMeet.length === 1) {
    suggestions.push('expanding your gender preferences');
  }

  if (user.age) {
    const restrictiveAge = user.age < 25 || user.age > 35;
    if (restrictiveAge) {
      suggestions.push('considering a wider age range');
    }
  }

  // Create personalized message based on profile completeness
  let message = `Hey ${firstName}! 🤔 I've looked through all the available profiles, but I haven't found any perfect matches for you right now.\n\n`;

  if (suggestions.length > 0) {
    message += `💡 **Here's how we can find you better matches:**\n`;
    message += suggestions.map(s => `• Try ${s}`).join('\n');
    message += '\n\n';
  }

  message += `🔄 **What happens next:**\n`;
  message += `• New users join daily, so check back soon!\n`;
  message += `• I'll keep learning your preferences\n`;
  message += `• Consider expanding your search criteria\n\n`;

  message += `✨ **Remember:** Quality matches are worth waiting for! The right person might join tomorrow. Stay positive! 💫`;

  return message;
};

// Calculate distance between two points (Haversine formula)
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const AIChatService = {
  getMatchmaking,
  handleAction,
  handleQuickQuestions,
  getCurrentMatch // New method for getting current match
};