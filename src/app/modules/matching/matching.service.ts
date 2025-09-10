import { Types } from 'mongoose';
import { User } from '../user/user.model';
import { UserInteraction } from '../user-interaction/user-interaction.model';
import { Match } from '../match/match.model';
import { RecommendationEngine } from '../recommendation/recommendation-engine.service';
import { MatchPrediction } from '../match-prediction/match-prediction.service';
import { IUser } from '../user/user.interface';
import { IMatchCandidate, IMatchFilters } from '../user-interaction/user-interaction.interface';

class MatchingService {
  private readonly DEFAULT_MAX_DISTANCE_KM = 50;
  private readonly DEFAULT_AGE_RANGE = { min: 18, max: 65 };
  private readonly MIN_MATCH_SCORE = 30; // 30% minimum match score
  private readonly MAX_CANDIDATES_PER_REQUEST = 20;

  /**
   * Get next match candidate excluding passed users
   */
  async getNextMatchExcludingPassed(userId: string, filters?: IMatchFilters, searchText?: string): Promise<IMatchCandidate | null> {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Get users that have been interacted with (passed or discovered)
    const interactedUserIds = await this.getInteractedUserIds(userId);
    
    let bestCandidate: IMatchCandidate | null = null;
    
    // First try to get AI-powered recommendations
    try {
      const aiRecommendations = await RecommendationEngine.getPersonalizedRecommendations(userId, 20);
      if (aiRecommendations && aiRecommendations.length > 0) {
        // Filter out interacted users
        const availableRecommendations = aiRecommendations.filter(
          userId => !interactedUserIds.includes(userId)
        );
        
        // Convert AI recommendations to match candidates and find the best one
        let bestAiCandidate: IMatchCandidate | null = null;
        let bestAiScore = 0;
        
        for (const recommendationId of availableRecommendations) {
          const recommendedUser = await User.findById(recommendationId);
          if (recommendedUser) {
            // Apply text search filter if provided
            if (searchText && !this.matchesSearchText(recommendedUser, searchText)) {
              continue;
            }
            
            // Get AI prediction score for this user
            const aiScore = await RecommendationEngine.predictRating(userId, recommendationId);
            const matchCandidate = await this.convertToMatchCandidate(user, recommendedUser, aiScore);
            
            if (matchCandidate.match_score > bestAiScore) {
              bestAiScore = matchCandidate.match_score;
              bestAiCandidate = matchCandidate;
            }
          }
        }
        
        if (bestAiCandidate) {
          bestCandidate = bestAiCandidate;
        }
      }
    } catch (error) {
      console.warn('AI recommendations failed, falling back to traditional matching:', error);
    }
    
    // If no AI recommendation found, use traditional matching
    if (!bestCandidate) {
      const candidates = await this.findPotentialMatches(user, filters, interactedUserIds, 20, searchText);
      
      if (candidates.length > 0) {
        const scoredCandidates = await this.calculateMatchScores(user, candidates, searchText);
        // Candidates are already sorted by priority in calculateMatchScores method
        
        if (scoredCandidates.length > 0) {
          // Add randomization for candidates with same score to avoid returning same user repeatedly
          const topScore = scoredCandidates[0].match_score;
          const topCandidates = scoredCandidates.filter(candidate => candidate.match_score === topScore);
          
          if (topCandidates.length > 1) {
            // Randomly select from candidates with the same top score
            const randomIndex = Math.floor(Math.random() * topCandidates.length);
            bestCandidate = topCandidates[randomIndex];
          } else {
            bestCandidate = scoredCandidates[0];
          }
        }
      }
    }
    
    return bestCandidate;
  }

  /**
   * Get next match candidate for a user using AI recommendations
   */
  async getNextMatch(userId: string, filters?: IMatchFilters): Promise<IMatchCandidate | null> {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Get users that have been interacted with (passed or discovered)
    const interactedUserIds = await this.getInteractedUserIds(userId);
    
    // First try to get AI-powered recommendations
    try {
      const aiRecommendations = await RecommendationEngine.getPersonalizedRecommendations(userId, 5);
      if (aiRecommendations && aiRecommendations.length > 0) {
        // Filter out already interacted users
        const availableRecommendations = aiRecommendations.filter(
          userId => !interactedUserIds.includes(userId)
        );
        
        if (availableRecommendations.length > 0) {
          // Get the top AI recommendation and convert to match candidate
          const topRecommendationId = availableRecommendations[0];
          const recommendedUser = await User.findById(topRecommendationId);
          
          if (recommendedUser) {
            // Get AI prediction score for this user
            const aiScore = await RecommendationEngine.predictRating(userId, topRecommendationId);
            const matchCandidate = await this.convertToMatchCandidate(user, recommendedUser, aiScore);
            return matchCandidate;
          }
        }
      }
    } catch (error) {
      console.warn('AI recommendations failed, falling back to traditional matching:', error);
    }
    
    // Fallback to traditional matching if AI fails
    const candidates = await this.findPotentialMatches(user, filters, interactedUserIds);
    
    if (candidates.length === 0) {
      return null;
    }

    // Calculate match scores and compatibility factors
    const scoredCandidates = await this.calculateMatchScores(user, candidates);
    
    // Sort by match score and add randomization for same scores
    const sortedCandidates = scoredCandidates.sort((a, b) => b.match_score - a.match_score);
    
    if (sortedCandidates.length > 0) {
      // Add randomization for candidates with same score to avoid returning same user repeatedly
      const topScore = sortedCandidates[0].match_score;
      const topCandidates = sortedCandidates.filter(candidate => candidate.match_score === topScore);
      
      if (topCandidates.length > 1) {
        // Randomly select from candidates with the same top score
        const randomIndex = Math.floor(Math.random() * topCandidates.length);
        return topCandidates[randomIndex];
      }
    }
    
    return sortedCandidates[0] || null;
  }

  /**
   * Get single best match candidate for a user using AI predictions
   * This method shows all potential matches including previously discovered users
   */
  async getMultipleMatches(userId: string, limit: number = 1, filters?: IMatchFilters, searchText?: string): Promise<IMatchCandidate[]> {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Get users that have been passed only (not discovered users)
    const passedUserIds = await this.getPassedUserIds(userId);
    
    let bestCandidate: IMatchCandidate | null = null;
    
    // First try to get AI-powered recommendations
    try {
      const aiRecommendations = await RecommendationEngine.getPersonalizedRecommendations(userId, 10);
      if (aiRecommendations && aiRecommendations.length > 0) {
        // Filter out already passed users (allow discovered users to appear again)
        const availableRecommendations = aiRecommendations.filter(
          userId => !passedUserIds.includes(userId)
        );
        
        // Convert AI recommendations to match candidates and find the best one
        let bestAiCandidate: IMatchCandidate | null = null;
        let bestAiScore = 0;
        
        for (const recommendationId of availableRecommendations) {
          const recommendedUser = await User.findById(recommendationId);
          if (recommendedUser) {
            // Apply text search filter if provided
            if (searchText && !this.matchesSearchText(recommendedUser, searchText)) {
              continue;
            }
            
            // Get AI prediction score for this user
            const aiScore = await RecommendationEngine.predictRating(userId, recommendationId);
            const matchCandidate = await this.convertToMatchCandidate(user, recommendedUser, aiScore);
            
            if (matchCandidate.match_score > bestAiScore) {
              bestAiScore = matchCandidate.match_score;
              bestAiCandidate = matchCandidate;
            }
          }
        }
        
        if (bestAiCandidate) {
          bestCandidate = bestAiCandidate;
        }
      }
    } catch (error) {
      console.warn('AI recommendations failed, falling back to traditional matching:', error);
    }
    
    // If no AI recommendation found, use traditional matching
    if (!bestCandidate) {
      const candidates = await this.findPotentialMatches(user, filters, passedUserIds, 20, searchText);
      
      if (candidates.length > 0) {
        const scoredCandidates = await this.calculateMatchScores(user, candidates, searchText);
        // Candidates are already sorted by priority in calculateMatchScores method
        
        if (scoredCandidates.length > 0) {
          bestCandidate = scoredCandidates[0];
        }
      }
    }
    
    return bestCandidate ? [bestCandidate] : [];
  }

  /**
   * Handle user interaction (pass or discover) with AI learning
   */
  async handleUserInteraction(
    userId: string, 
    targetUserId: string, 
    action: 'pass' | 'discover'
  ): Promise<{ success: boolean; isMatch?: boolean; matchId?: string }> {
    // Record the interaction
    await UserInteraction.recordInteraction(userId, targetUserId, action);
    
    // Update AI taste profiles based on user interaction
    try {
      if (action === 'discover') {
        // Positive feedback - user liked this profile
        // Update taste profiles asynchronously (no parameters needed)
        RecommendationEngine.updateTasteProfiles().catch(error => {
          console.warn('Failed to update taste profiles:', error);
        });
      } else if (action === 'pass') {
        // Negative feedback - user didn't like this profile
        // Update taste profiles asynchronously (no parameters needed)
        RecommendationEngine.updateTasteProfiles().catch(error => {
          console.warn('Failed to update taste profiles:', error);
        });
      }
    } catch (error) {
      console.warn('Failed to update AI taste profiles:', error);
    }
    
    if (action === 'discover') {
      // Check if the target user has also discovered this user (mutual like)
      const mutualInteraction = await UserInteraction.findOne({
        user_id: new Types.ObjectId(targetUserId),
        target_user_id: new Types.ObjectId(userId),
        action: 'discover'
      });
      
      if (mutualInteraction) {
        // Use AI to predict match success before creating match
        try {
          const matchPrediction = await MatchPrediction.calculateMatchPrediction(userId, targetUserId);
          console.log(`Match prediction for ${userId} and ${targetUserId}:`, matchPrediction);
        } catch (error) {
          console.warn('Match prediction failed:', error);
        }
        
        // Create or update match record
        const match = await this.createMutualMatch(userId, targetUserId);
        return {
          success: true,
          isMatch: true,
          matchId: match._id.toString()
        };
      }
    }
    
    return { success: true, isMatch: false };
  }

  /**
   * Get user's match history and statistics
   */
  async getMatchStats(userId: string): Promise<{
    total_interactions: number;
    passes: number;
    discovers: number;
    mutual_matches: number;
    recent_interactions: any[];
  }> {
    const interactions = await UserInteraction.find({ user_id: new Types.ObjectId(userId) });
    
    const passes = interactions.filter(i => i.action === 'pass').length;
    const discovers = interactions.filter(i => i.action === 'discover').length;
    
    const mutualMatches = await Match.find({
      $or: [
        { user_a: new Types.ObjectId(userId) },
        { user_b: new Types.ObjectId(userId) }
      ],
      status: 'mutual_like'
    }).countDocuments();
    
    const recentInteractions = await UserInteraction.getInteractionHistory(userId, 10);
    
    return {
      total_interactions: interactions.length,
      passes,
      discovers,
      mutual_matches: mutualMatches,
      recent_interactions: recentInteractions
    };
  }

  /**
   * Private method to get users that have been interacted with
   */
  private async getInteractedUserIds(userId: string): Promise<string[]> {
    const interactions = await UserInteraction.find({
      user_id: new Types.ObjectId(userId)
    }).select('target_user_id');
    
    return interactions.map(interaction => interaction.target_user_id.toString());
  }

  /**
   * Private method to get users that have been passed
   */
  private async getPassedUserIds(userId: string): Promise<string[]> {
    const interactions = await UserInteraction.find({
      user_id: new Types.ObjectId(userId),
      action: 'pass'
    }).select('target_user_id');
    
    return interactions.map(interaction => interaction.target_user_id.toString());
  }

  /**
   * Private method to find potential matches with filtering
   */
  private async findPotentialMatches(
    user: IUser, 
    filters?: IMatchFilters, 
    excludeUserIds: string[] = [],
    limit: number = this.MAX_CANDIDATES_PER_REQUEST,
    searchText?: string
  ): Promise<IUser[]> {
    const query: any = {
      _id: { 
        $ne: (user as any)._id,
        $nin: excludeUserIds.map(id => new Types.ObjectId(id))
      },
      isDeleted: false,
      status: 'active'
    };

    // Gender preference filtering
    if (user.likeToMeet && user.likeToMeet.length > 0) {
      query.gender = { $in: user.likeToMeet };
    }

    // Age range filtering
    const ageRange = filters?.age_range || this.DEFAULT_AGE_RANGE;
    query.age = { $gte: ageRange.min, $lte: ageRange.max };

    // Text search filtering
    if (searchText && searchText.trim()) {
      const searchRegex = new RegExp(searchText.trim().split(' ').join('|'), 'i');
      query.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { 'interests.hobbies': { $in: [searchRegex] } },
        { 'interests.creativeOutlets': { $in: [searchRegex] } },
        { 'interests.fitnessAndSports': { $in: [searchRegex] } },
        { 'interests.entertainment': { $in: [searchRegex] } },
        { 'lifestyle.occupation': searchRegex },
        { 'lifestyle.education': searchRegex }
      ];
    }

    // Location-based filtering using MongoDB geospatial query
    if (user.location && user.location.coordinates) {
      const maxDistance = (filters?.max_distance_km || this.DEFAULT_MAX_DISTANCE_KM) * 1000; // Convert to meters
      
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: user.location.coordinates
          },
          $maxDistance: maxDistance
        }
      };
    }

    return User.find(query)
      .limit(limit * 2) // Get more candidates for better scoring
      .lean();
  }

  /**
   * Private method to calculate match scores and compatibility factors
   */
  private async calculateMatchScores(user: IUser, candidates: IUser[], searchText?: string): Promise<IMatchCandidate[]> {
    const scoredCandidates: IMatchCandidate[] = [];
    
    for (const candidate of candidates) {
      try {
        // Calculate distance (only if both users have location)
        let distance = 0;
        let locationScore = 0.5; // Default neutral score
        
        if (user.location && candidate.location && 
            user.location.coordinates && candidate.location.coordinates) {
          distance = this.calculateDistance(
            user.location.coordinates,
            candidate.location.coordinates
          );
          locationScore = this.calculateLocationScore(distance);
        }
        
        // Calculate various compatibility scores
        const interestScore = this.calculateInterestScore(user.interests, candidate.interests);
        const agePreferenceScore = this.calculateAgePreferenceScore(user.age, candidate.age);
        const lifestyleScore = this.calculateLifestyleScore(user.lifestyle, candidate.lifestyle);
        
        // Calculate text search score if search text is provided
        let textSearchScore: number | undefined;
        if (searchText && searchText.trim()) {
          textSearchScore = this.calculateTextSearchScore(candidate, searchText);
        }
        
        // Calculate overall match score with priority-based weighting
        const matchScore = this.calculateOverallMatchScore({
          location_score: locationScore,
          interest_score: interestScore,
          age_preference_score: agePreferenceScore,
          lifestyle_score: lifestyleScore,
          text_search_score: textSearchScore
        });
        
        // Only include candidates above minimum score threshold
        if (matchScore >= this.MIN_MATCH_SCORE) {
          const candidateData: IMatchCandidate = {
            _id: (candidate as any)._id.toString(),
            firstName: candidate.firstName,
            lastName: candidate.lastName,
            age: candidate.age,
            images: candidate.image || [],
            location: candidate.location || { type: 'Point', coordinates: [0, 0] },
            interests: candidate.interests,
            aboutMe: candidate.aboutMe,
            match_score: matchScore,
            distance_km: distance,
            compatibility_factors: {
              location_score: Math.round(locationScore * 100),
              interest_score: Math.round(interestScore * 100),
              age_preference_score: Math.round(agePreferenceScore * 100),
              lifestyle_score: Math.round(lifestyleScore * 100)
            }
          };
          
          // Add text search score to compatibility factors if available
          if (textSearchScore !== undefined) {
            (candidateData.compatibility_factors as any).text_search_score = Math.round(textSearchScore * 100);
          }
          
          scoredCandidates.push(candidateData);
        }
      } catch (error) {
        console.error(`Error calculating match score for candidate ${(candidate as any)._id}:`, error);
        continue;
      }
    }
    
    // Priority-based sorting:
    // 1. Location distance (nearest first)
    // 2. Text search relevance (if search text provided)
    // 3. Overall match score
    return scoredCandidates.sort((a, b) => {
      // Primary: Location distance (nearest first)
      if (a.distance_km !== b.distance_km) {
        return a.distance_km - b.distance_km;
      }
      
      // Secondary: Text search relevance (if available)
      const aTextScore = (a.compatibility_factors as any).text_search_score || 0;
      const bTextScore = (b.compatibility_factors as any).text_search_score || 0;
      if (aTextScore !== bTextScore) {
        return bTextScore - aTextScore; // Higher text search score first
      }
      
      // Tertiary: Overall match score
      return b.match_score - a.match_score;
    });
  }

  /**
   * Calculate distance between two coordinates in kilometers
   */
  private calculateDistance(coords1: [number, number], coords2: [number, number]): number {
    const [lon1, lat1] = coords1;
    const [lon2, lat2] = coords2;
    
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Calculate location compatibility score (closer = higher score)
   */
  private calculateLocationScore(distanceKm: number): number {
    if (distanceKm <= 5) return 1.0;
    if (distanceKm <= 15) return 0.8;
    if (distanceKm <= 30) return 0.6;
    if (distanceKm <= 50) return 0.4;
    return 0.2;
  }

  /**
   * Calculate interest compatibility score
   */
  private calculateInterestScore(userInterests: any, candidateInterests: any): number {
    if (!userInterests || !candidateInterests) return 0.5;
    
    let totalMatches = 0;
    let totalCategories = 0;
    
    // Compare each interest category
    const categories = ['hobbies', 'creativeOutlets', 'fitnessAndSports', 'entertainment', 
                      'leisureActivities', 'musicGenres', 'healthAndWellness', 'readingAndContent'];
    
    for (const category of categories) {
      const userCategoryInterests = userInterests[category] || [];
      const candidateCategoryInterests = candidateInterests[category] || [];
      
      if (userCategoryInterests.length > 0 || candidateCategoryInterests.length > 0) {
        totalCategories++;
        
        const commonInterests = userCategoryInterests.filter((interest: string) => 
          candidateCategoryInterests.includes(interest)
        );
        
        if (commonInterests.length > 0) {
          totalMatches += commonInterests.length / Math.max(userCategoryInterests.length, candidateCategoryInterests.length);
        }
      }
    }
    
    return totalCategories > 0 ? totalMatches / totalCategories : 0.5;
  }

  /**
   * Calculate age preference compatibility score
   */
  private calculateAgePreferenceScore(userAge: number, candidateAge: number): number {
    const ageDifference = Math.abs(userAge - candidateAge);
    
    if (ageDifference <= 2) return 1.0;
    if (ageDifference <= 5) return 0.8;
    if (ageDifference <= 10) return 0.6;
    if (ageDifference <= 15) return 0.4;
    return 0.2;
  }

  /**
   * Calculate lifestyle compatibility score
   */
  private calculateLifestyleScore(userLifestyle: any, candidateLifestyle: any): number {
    if (!userLifestyle || !candidateLifestyle) return 0.5;
    
    let matches = 0;
    let total = 0;
    
    const lifestyleFields = ['sleepingStyle', 'loveStyle', 'weekends', 'traveling', 'homeEnvironment', 'livingSpace'];
    
    for (const field of lifestyleFields) {
      if (userLifestyle[field] && candidateLifestyle[field]) {
        total++;
        if (userLifestyle[field] === candidateLifestyle[field]) {
          matches++;
        }
      }
    }
    
    return total > 0 ? matches / total : 0.5;
  }

  /**
   * Calculate overall match score from individual factors
   */
  private calculateOverallMatchScore(factors: {
    location_score: number;
    interest_score: number;
    age_preference_score: number;
    lifestyle_score: number;
    text_search_score?: number;
  }): number {
    // Priority-based weighted scoring
    // 1. Location is primary factor (50%)
    // 2. Text search relevance (25% if provided)
    // 3. Other factors share remaining weight
    const hasTextSearch = factors.text_search_score !== undefined;
    
    const weights = hasTextSearch ? {
      location: 0.40,        // Primary: Location proximity
      text_search: 0.30,     // Secondary: Text search relevance
      interest: 0.15,        // Tertiary: Interest compatibility
      age: 0.10,             // Quaternary: Age preference
      lifestyle: 0.05        // Minimal: Lifestyle compatibility
    } : {
      location: 0.50,        // Primary: Location proximity
      interest: 0.25,        // Secondary: Interest compatibility
      age: 0.15,             // Tertiary: Age preference
      lifestyle: 0.10        // Quaternary: Lifestyle compatibility
    };
    
    let score = (
      factors.location_score * weights.location +
      factors.interest_score * weights.interest +
      factors.age_preference_score * weights.age +
      factors.lifestyle_score * weights.lifestyle
    );
    
    // Add text search score if provided
    if (hasTextSearch && factors.text_search_score !== undefined) {
      score += factors.text_search_score * (weights.text_search || 0);
    }
    
    // Convert to percentage (0-100)
    return Math.round(score * 100);
  }

  /**
   * Convert user to match candidate with AI-enhanced scoring
   */
  private async convertToMatchCandidate(user: IUser, candidate: IUser, aiScore?: number): Promise<IMatchCandidate> {
    // Calculate distance (only if both users have location)
    let distance = 0;
    let locationScore = 0.5; // Default neutral score
    
    if (user.location && candidate.location && 
        user.location.coordinates && candidate.location.coordinates) {
      distance = this.calculateDistance(
        user.location.coordinates,
        candidate.location.coordinates
      );
      locationScore = this.calculateLocationScore(distance);
    }
    
    // Calculate compatibility factors
    const interestScore = this.calculateInterestScore(user.interests, candidate.interests);
    const agePreferenceScore = this.calculateAgePreferenceScore(user.age, candidate.age);
    const lifestyleScore = this.calculateLifestyleScore(user.lifestyle, candidate.lifestyle);
    
    // Use AI score if available, otherwise calculate traditional score
    const matchScorePercentage = aiScore || this.calculateOverallMatchScore({
      location_score: locationScore,
      interest_score: interestScore,
      age_preference_score: agePreferenceScore,
      lifestyle_score: lifestyleScore
    });
    
    return {
      _id: (candidate as any)._id.toString(),
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      age: candidate.age,
      images: candidate.image || [],
      location: candidate.location || { type: 'Point', coordinates: [0, 0] },
      interests: candidate.interests,
      aboutMe: candidate.aboutMe,
      match_score: matchScorePercentage,
      distance_km: distance,
      compatibility_factors: {
        location_score: Math.round(locationScore * 100),
        interest_score: Math.round(interestScore * 100),
        age_preference_score: Math.round(agePreferenceScore * 100),
        lifestyle_score: Math.round(lifestyleScore * 100)
      }
    };
  }

  /**
   * Create mutual match record
   */
  /**
   * Helper method to check if a user matches search text
   */
  private matchesSearchText(user: IUser, searchText: string): boolean {
    if (!searchText || !searchText.trim()) {
      return true;
    }

    const searchTerms = searchText.toLowerCase().trim().split(' ');
    const userText = [
      user.firstName?.toLowerCase() || '',
      user.lastName?.toLowerCase() || '',
      ...(user.interests?.hobbies || []).map(h => h.toLowerCase()),
      ...(user.interests?.creativeOutlets || []).map(c => c.toLowerCase()),
      ...(user.interests?.fitnessAndSports || []).map(f => f.toLowerCase()),
      ...(user.interests?.entertainment || []).map(e => e.toLowerCase()),
      user.eduJob?.jobTitle?.toLowerCase() || '',
      user.eduJob?.educationLevel?.toLowerCase() || '',
      user.lifestyle?.sleepingStyle?.toLowerCase() || '',
      user.lifestyle?.loveStyle?.toLowerCase() || '',
      user.lifestyle?.weekends?.toLowerCase() || '',
      user.lifestyle?.traveling?.toLowerCase() || '',
      user.lifestyle?.homeEnvironment?.toLowerCase() || '',
      user.lifestyle?.livingSpace?.toLowerCase() || ''
    ].join(' ');

    return searchTerms.some(term => userText.includes(term));
  }

  /**
   * Calculate text search relevance score based on how well user matches search terms
   */
  private calculateTextSearchScore(user: IUser, searchText: string): number {
    if (!searchText || !searchText.trim()) {
      return 0.5; // Neutral score when no search text
    }

    const searchTerms = searchText.toLowerCase().trim().split(' ');
    let totalMatches = 0;
    let weightedScore = 0;

    // Define weighted fields for text matching
    const searchFields = [
      { field: user.firstName?.toLowerCase() || '', weight: 0.15 },
      { field: user.lastName?.toLowerCase() || '', weight: 0.15 },
      { field: user.eduJob?.jobTitle?.toLowerCase() || '', weight: 0.25 },
      { field: user.eduJob?.educationLevel?.toLowerCase() || '', weight: 0.20 },
      { field: (user.interests?.hobbies || []).join(' ').toLowerCase(), weight: 0.15 },
      { field: (user.interests?.creativeOutlets || []).join(' ').toLowerCase(), weight: 0.10 },
      { field: (user.interests?.fitnessAndSports || []).join(' ').toLowerCase(), weight: 0.10 },
      { field: (user.interests?.entertainment || []).join(' ').toLowerCase(), weight: 0.10 },
      { field: user.lifestyle?.sleepingStyle?.toLowerCase() || '', weight: 0.05 },
      { field: user.lifestyle?.loveStyle?.toLowerCase() || '', weight: 0.05 },
      { field: user.lifestyle?.weekends?.toLowerCase() || '', weight: 0.05 },
      { field: user.lifestyle?.traveling?.toLowerCase() || '', weight: 0.05 },
      { field: user.lifestyle?.homeEnvironment?.toLowerCase() || '', weight: 0.05 },
      { field: user.lifestyle?.livingSpace?.toLowerCase() || '', weight: 0.05 }
    ];

    for (const term of searchTerms) {
      for (const fieldData of searchFields) {
        if (fieldData.field.includes(term)) {
          totalMatches++;
          weightedScore += fieldData.weight;
        }
      }
    }

    // Calculate relevance score (0-1)
    const relevanceScore = Math.min(weightedScore, 1.0);
    
    // Boost score for multiple matches
    const matchBonus = Math.min(totalMatches * 0.1, 0.3);
    
    return Math.min(relevanceScore + matchBonus, 1.0);
  }

  private async createMutualMatch(userId: string, targetUserId: string): Promise<any> {
    // Check if match already exists
    let match = await Match.findMatchBetweenUsers(userId, targetUserId);
    
    if (match) {
      // Update existing match to mutual_like status
      match.status = 'mutual_like';
      return match.save();
    } else {
      // Create new match record with AI prediction
      let matchData: any = {
        user_a: new Types.ObjectId(userId),
        user_b: new Types.ObjectId(targetUserId),
        status: 'mutual_like'
      };
      
      // Try to get AI match prediction for enhanced match data
      try {
        const prediction = await MatchPrediction.calculateMatchPrediction(userId, targetUserId);
        if (prediction) {
          matchData = {
            ...matchData,
            user_a_to_b_score: prediction.user_a_to_b_score || 0.5,
            user_b_to_a_score: prediction.user_b_to_a_score || 0.5,
            mutual_attraction_score: prediction.mutual_attraction_score || 0.5,
            match_strength: prediction.match_strength || 'medium',
            prediction_confidence: prediction.prediction_confidence || 0.5,
            factors: prediction.factors || {}
          };
        }
      } catch (error) {
        console.warn('Failed to get AI match prediction, using default values:', error);
        // Set default values if AI prediction fails
        matchData = {
          ...matchData,
          user_a_to_b_score: 0.5,
          user_b_to_a_score: 0.5,
          mutual_attraction_score: 0.5,
          match_strength: 'medium',
          prediction_confidence: 0.5,
          factors: {
            looks_influence: 0.5,
            taste_similarity: 0.5,
            personality_compatibility: 0.5,
            lifestyle_alignment: 0.5,
            communication_style: 0.5,
            shared_interests: 0.5,
            location_proximity: 0.5,
            age_compatibility: 0.5
          }
        };
      }
      
      match = new Match(matchData);
      return match.save();
    }
  }
}

export const MatchingServiceInstance = new MatchingService();