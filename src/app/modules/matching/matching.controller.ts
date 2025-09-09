import { Request, Response } from 'express';
import { MatchingServiceInstance } from './matching.service';
import { IMatchFilters } from '../user-interaction/user-interaction.interface';
import { UserInteraction } from '../user-interaction/user-interaction.model';
import { Match } from '../match/match.model';
import { Types } from 'mongoose';


class MatchingController {
  /**
   * Get next match candidate for a user
   * GET /api/matching/next-match
   */
  async getNextMatch(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };

      const filters: IMatchFilters = {
        max_distance_km: req.query.max_distance ? parseInt(req.query.max_distance as string) : undefined,
        age_range: {
          min: req.query.min_age ? parseInt(req.query.min_age as string) : 18,
          max: req.query.max_age ? parseInt(req.query.max_age as string) : 65
        }
      };

      const matchCandidate = await MatchingServiceInstance.getNextMatch(id, filters);

      if (!matchCandidate) {
        res.status(200).json({
          success: true,
          message: 'No more matches available',
          data: null
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Match candidate found',
        data: matchCandidate
      });
    } catch (error) {
      console.error('Error getting next match:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get best match candidate
   * GET /api/matching/candidates
   */
  async getMultipleMatches(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };
      const searchText = req.query.search as string;
      const filters: IMatchFilters = {
        max_distance_km: req.query.max_distance ? parseInt(req.query.max_distance as string) : undefined,
        age_range: {
          min: req.query.min_age ? parseInt(req.query.min_age as string) : 18,
          max: req.query.max_age ? parseInt(req.query.max_age as string) : 65
        }
      };

      const candidates = await MatchingServiceInstance.getMultipleMatches(id, 1, filters, searchText);

      if (candidates.length === 0) {
        res.status(200).json({
          success: true,
          message: 'No match candidates found',
          data: null
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Best match candidate found',
        data: candidates[0]
      });
    } catch (error) {
      console.error('Error getting best match:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get next match excluding passed users
   * GET /api/matching/next-match
   */
  async getNextMatchExcludingPassed(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };
      const searchText = req.query.search as string;
      const filters: IMatchFilters = {
        max_distance_km: req.query.max_distance ? parseInt(req.query.max_distance as string) : undefined,
        age_range: {
          min: req.query.min_age ? parseInt(req.query.min_age as string) : 18,
          max: req.query.max_age ? parseInt(req.query.max_age as string) : 65
        }
      };

      const matchCandidate = await MatchingServiceInstance.getNextMatchExcludingPassed(id, filters, searchText);

      if (!matchCandidate) {
        res.status(200).json({
          success: true,
          message: 'No more matches available',
          data: null
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Next match candidate found',
        data: matchCandidate
      });
    } catch (error) {
      console.error('Error getting next match:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Handle user interaction (pass or discover)
   * POST /api/matching/interact
   */
  async handleInteraction(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };


      const { target_user_id, action } = req.body;

      if (!target_user_id || !action) {
        res.status(400).json({
          success: false,
          message: 'target_user_id and action are required'
        });
        return;
      }

      if (!['pass', 'discover'].includes(action)) {
        res.status(400).json({
          success: false,
          message: 'action must be either "pass" or "discover"'
        });
        return;
      }

      const result = await MatchingServiceInstance.handleUserInteraction(id, target_user_id, action);

      res.status(200).json({
        success: true,
        message: result.isMatch ? 'It\'s a match!' : `${action} recorded successfully`,
        data: result
      });
    } catch (error) {
      console.error('Error handling user interaction:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get user's match statistics
   * GET /api/matching/stats
   */
  async getMatchStats(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };

      const stats = await MatchingServiceInstance.getMatchStats(id);

      res.status(200).json({
        success: true,
        message: 'Match statistics retrieved successfully',
        data: stats
      });
    } catch (error) {
      console.error('Error getting match stats:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get user's match history
   * GET /api/matching/history
   */
  async getMatchHistory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };

      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const skip = (page - 1) * limit;


      const interactions = await UserInteraction.find({ user_id: id })
        .populate('target_user_id', 'firstName lastName age image location aboutMe')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit);

      const total = await UserInteraction.countDocuments({ user_id: id });

      res.status(200).json({
        success: true,
        message: 'Match history retrieved successfully',
        data: {
          interactions,
          pagination: {
            current_page: page,
            total_pages: Math.ceil(total / limit),
            total_items: total,
            items_per_page: limit
          }
        }
      });
    } catch (error) {
      console.error('Error getting match history:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get mutual matches (people who both discovered each other)
   * GET /api/matching/mutual-matches
   */
  async getMutualMatches(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.user as { id: string };


      const mutualMatches = await Match.find({
        $or: [
          { user_a: new Types.ObjectId(id) },
          { user_b: new Types.ObjectId(id) }
        ],
        status: 'mutual_like'
      })
        .populate('user_a', 'firstName lastName age image location aboutMe')
        .populate('user_b', 'firstName lastName age image location aboutMe')
        .sort({ createdAt: -1 });

      // Format the response to show the other user's data
      const formattedMatches = mutualMatches.map((match: any) => {
        const otherUser = match.user_a._id.toString() === id ? match.user_b : match.user_a;
        return {
          match_id: match._id,
          user: otherUser,
          match_date: match.createdAt,
          match_strength: match.match_strength,
          mutual_attraction_score: match.mutual_attraction_score
        };
      });

      res.status(200).json({
        success: true,
        message: 'Mutual matches retrieved successfully',
        data: formattedMatches,
        count: formattedMatches.length
      });
    } catch (error) {
      console.error('Error getting mutual matches:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export const MatchingControllerInstance = new MatchingController();