import express from 'express';
import { UserRouter } from '../app/modules/user/user.route';
import { AuthRouter } from '../app/modules/auth/auth.route';
import SettingsRouter from '../app/modules/settings/settings.route';
import { JobBoardRoutes } from '../app/modules/jobBoard/jobBoard.route';
import { TendersRoutes } from '../app/modules/tenders/tenders.route';
import { CompanyRoutes } from '../app/modules/company/company.route';
import { FreelancerProfileRouter } from '../app/modules/freelancerProfile/freelancerProfile.router';

const router = express.Router();
const routes = [
     {
          path: '/auth',
          route: AuthRouter,
     },
     {
          path: '/users',
          route: UserRouter,
     },
     {
          path: '/settings',
          route: SettingsRouter,
     },
     {
          path: '/jobs',
          route: JobBoardRoutes,
     },
     {
          path: '/tenders',
          route: TendersRoutes,
     },
     {
          path: '/company',
          route: CompanyRoutes,
     },
     {
          path: '/freelancer-profile',
          route: FreelancerProfileRouter,
     }
];

routes.forEach((element) => {
     if (element?.path && element?.route) {
          router.use(element?.path, element?.route);
     }
});

export default router;
