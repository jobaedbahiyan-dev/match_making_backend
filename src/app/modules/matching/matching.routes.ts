import { Router } from 'express';
import { MatchingControllerInstance } from './matching.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';

const router = Router();

router.get('/next-match', auth(USER_ROLES.USER), MatchingControllerInstance.getNextMatchExcludingPassed.bind(MatchingControllerInstance));

router.get('/candidates', auth(USER_ROLES.USER), MatchingControllerInstance.getMultipleMatches.bind(MatchingControllerInstance));

router.post('/interact', auth(USER_ROLES.USER), MatchingControllerInstance.handleInteraction.bind(MatchingControllerInstance));


router.get('/stats', auth(USER_ROLES.USER), MatchingControllerInstance.getMatchStats.bind(MatchingControllerInstance));

router.get('/history', auth(USER_ROLES.USER), MatchingControllerInstance.getMatchHistory.bind(MatchingControllerInstance));

router.get('/mutual-matches', auth(USER_ROLES.USER), MatchingControllerInstance.getMutualMatches.bind(MatchingControllerInstance));

export const MatchRouter = router;