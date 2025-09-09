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
  private readonly MIN_MATCH_SCORE = 0.3;
  private readonly MAX_CANDIDATES_PER_REQUEST = 20;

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
    
    // Sort by match score and return the best candidate
    const sortedCandidates = scoredCandidates.sort((a, b) => b.match_score - a.match_score);
    
    return sortedCandidates[0] || null;
  }

  /**
   * Get multiple match candidates for a user using AI predictions
   */
  async getMultipleMatches(userId: string, limit: number = 10, filters?: IMatchFilters): Promise<IMatchCandidate[]> {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    // Get users that have been interacted with
    const interactedUserIds = await this.getInteractedUserIds(userId);
    
    let finalCandidates: IMatchCandidate[] = [];
    
    // First try to get AI-powered recommendations
    try {
      const aiRecommendations = await RecommendationEngine.getPersonalizedRecommendations(userId, limit * 2);
      if (aiRecommendations && aiRecommendations.length > 0) {
        // Filter out already interacted users
        const availableRecommendations = aiRecommendations.filter(
          userId => !interactedUserIds.includes(userId)
        );
        
        // Convert AI recommendations to match candidates
        for (const recommendationId of availableRecommendations.slice(0, limit)) {
          const recommendedUser = await User.findById(recommendationId);
          if (recommendedUser) {
            // Get AI prediction score for this user
            const aiScore = await RecommendationEngine.predictRating(userId, recommendationId);
            const matchCandidate = await this.convertToMatchCandidate(user, recommendedUser, aiScore);
            finalCandidates.push(matchCandidate);
          }
        }
      }
    } catch (error) {
      console.warn('AI recommendations failed, falling back to traditional matching:', error);
    }
    
    // If we don't have enough AI recommendations, fill with traditional matching
    if (finalCandidates.length < limit) {
      const remainingLimit = limit - finalCandidates.length;
      const existingUserIds = finalCandidates.map(c => c._id);
      const allExcludedIds = [...interactedUserIds, ...existingUserIds];
      
      const candidates = await this.findPotentialMatches(user, filters, allExcludedIds, remainingLimit * 2);
      
      if (candidates.length > 0) {
        const scoredCandidates = await this.calculateMatchScores(user, candidates);
        const sortedCandidates = scoredCandidates
          .sort((a, b) => b.match_score - a.match_score)
          .slice(0, remainingLimit);
        
        finalCandidates.push(...sortedCandidates);
      }
    }
    
    return finalCandidates.slice(0, limit);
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
   * Private method to find potential matches with filtering
   */
  private async findPotentialMatches(
    user: IUser, 
    filters?: IMatchFilters, 
    excludeUserIds: string[] = [],
    limit: number = this.MAX_CANDIDATES_PER_REQUEST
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
  private async calculateMatchScores(user: IUser, candidates: IUser[]): Promise<IMatchCandidate[]> {
    const scoredCandidates: IMatchCandidate[] = [];
    
    for (const candidate of candidates) {
      try {
        // Calculate distance
        const distance = this.calculateDistance(
          user.location.coordinates,
          candidate.location.coordinates
        );
        
        // Calculate various compatibility scores
        const locationScore = this.calculateLocationScore(distance);
        const interestScore = this.calculateInterestScore(user.interests, candidate.interests);
        const agePreferenceScore = this.calculateAgePreferenceScore(user.age, candidate.age);
        const lifestyleScore = this.calculateLifestyleScore(user.lifestyle, candidate.lifestyle);
        
        // Calculate overall match score
        const matchScore = this.calculateOverallMatchScore({
          location_score: locationScore,
          interest_score: interestScore,
          age_preference_score: agePreferenceScore,
          lifestyle_score: lifestyleScore
        });
        
        // Only include candidates above minimum score threshold
        if (matchScore >= this.MIN_MATCH_SCORE) {
          scoredCandidates.push({
            _id: (candidate as any)._id.toString(),
            firstName: candidate.firstName,
            lastName: candidate.lastName,
            age: candidate.age,
            images: candidate.image || [],
            location: candidate.location,
            interests: candidate.interests,
            aboutMe: candidate.aboutMe,
            match_score: matchScore,
            distance_km: distance,
            compatibility_factors: {
              location_score: locationScore,
              interest_score: interestScore,
              age_preference_score: agePreferenceScore,
              lifestyle_score: lifestyleScore
            }
          });
        }
      } catch (error) {
        console.error(`Error calculating match score for candidate ${(candidate as any)._id}:`, error);
        continue;
      }
    }
    
    return scoredCandidates;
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
  }): number {
    // Weighted average of different factors
    const weights = {
      location: 0.25,
      interest: 0.35,
      age: 0.20,
      lifestyle: 0.20
    };
    
    return (
      factors.location_score * weights.location +
      factors.interest_score * weights.interest +
      factors.age_preference_score * weights.age +
      factors.lifestyle_score * weights.lifestyle
    );
  }

  /**
   * Convert user to match candidate with AI-enhanced scoring
   */
  private async convertToMatchCandidate(user: IUser, candidate: IUser, aiScore?: number): Promise<IMatchCandidate> {
    // Calculate distance
    const distance = this.calculateDistance(
      user.location.coordinates,
      candidate.location.coordinates
    );
    
    // Calculate compatibility factors
    const locationScore = this.calculateLocationScore(distance);
    const interestScore = this.calculateInterestScore(user.interests, candidate.interests);
    const agePreferenceScore = this.calculateAgePreferenceScore(user.age, candidate.age);
    const lifestyleScore = this.calculateLifestyleScore(user.lifestyle, candidate.lifestyle);
    
    // Use AI score if available, otherwise calculate traditional score
    const matchScore = aiScore || this.calculateOverallMatchScore({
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
      location: candidate.location,
      interests: candidate.interests,
      aboutMe: candidate.aboutMe,
      match_score: matchScore,
      distance_km: distance,
      compatibility_factors: {
        location_score: locationScore,
        interest_score: interestScore,
        age_preference_score: agePreferenceScore,
        lifestyle_score: lifestyleScore
      }
    };
  }

  /**
   * Create mutual match record
   */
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