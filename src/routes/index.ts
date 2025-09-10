import express from 'express';
import { UserRouter } from '../app/modules/user/user.route';
import { AuthRouter } from '../app/modules/auth/auth.route';
import SettingsRouter from '../app/modules/settings/settings.route';
import { PhotoRankingRoutes } from '../app/modules/photo-ranking/photo-ranking.route';
import { OnboardingRoutes } from '../app/modules/onboarding/onboarding.route';
import { AIChatRoutes } from '../app/modules/ai-chat/ai-chat.route';
import { MatchRouter } from '../app/modules/matching/matching.routes';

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
          path: '/photo-ranking',
          route: PhotoRankingRoutes,
     },
     {
          path: '/onboarding',
          route: OnboardingRoutes,
     },
     {
          path: '/ai-chat',
          route: AIChatRoutes,
     },
     {
          path: '/matching',
          route: MatchRouter,
     },
     {
          path: '/ai-chat',
          route: AIChatRoutes,
     }
];

routes.forEach((element) => {
     if (element?.path && element?.route) {
          router.use(element?.path, element?.route);
     }
});

export default router;
