import express from 'express';
import { DashboardController } from './dashboard.controller';
import auth from '../../middleware/auth';
import { USER_ROLES } from '../../../enums/user';
const router = express.Router();

router.get('/analysis', auth(USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN), DashboardController.getAnalysisStats);
router.get('/monthly-user-statistics', auth(USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN), DashboardController.getMonthlyUserStatistics);
router.get('/monthly-match-statistics', auth(USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN), DashboardController.getMonthlyMatchStatistics);

export const DashboardRouter = router;
