import { Router } from 'express';
import { MatchingControllerInstance } from './matching.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';

const router = Router();

/**
 * @route GET /api/matching/next-match
 * @desc Get next match candidate for authenticated user
 * @access Private
 * @query max_distance - Maximum distance in kilometers (optional)
 * @query min_age - Minimum age filter (optional)
 * @query max_age - Maximum age filter (optional)
 */
router.get('/next-match', auth(USER_ROLES.USER), MatchingControllerInstance.getNextMatch.bind(MatchingControllerInstance));

/**
 * @route GET /api/matching/candidates
 * @desc Get multiple match candidates for authenticated user
 * @access Private
 * @query limit - Number of candidates to return (default: 10)
 * @query max_distance - Maximum distance in kilometers (optional)
 * @query min_age - Minimum age filter (optional)
 * @query max_age - Maximum age filter (optional)
 */
router.get('/candidates', auth(USER_ROLES.USER), MatchingControllerInstance.getMultipleMatches.bind(MatchingControllerInstance));

/**
 * @route POST /api/matching/interact
 * @desc Handle user interaction (pass or discover)
 * @access Private
 * @body target_user_id - ID of the target user
 * @body action - 'pass' or 'discover'
 */
router.post('/interact', auth(USER_ROLES.USER), MatchingControllerInstance.handleInteraction.bind(MatchingControllerInstance));

/**
 * @route GET /api/matching/stats
 * @desc Get user's match statistics
 * @access Private
 */
router.get('/stats', auth(USER_ROLES.USER), MatchingControllerInstance.getMatchStats.bind(MatchingControllerInstance));

/**
 * @route GET /api/matching/history
 * @desc Get user's match interaction history
 * @access Private
 * @query page - Page number for pagination (default: 1)
 * @query limit - Items per page (default: 20)
 */
router.get('/history', auth(USER_ROLES.USER), MatchingControllerInstance.getMatchHistory.bind(MatchingControllerInstance));

/**
 * @route GET /api/matching/mutual-matches
 * @desc Get mutual matches (people who both discovered each other)
 * @access Private
 */
router.get('/mutual-matches', auth(USER_ROLES.USER), MatchingControllerInstance.getMutualMatches.bind(MatchingControllerInstance));

export default router;