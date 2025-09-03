import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import session from 'express-session';
import router from './routes';
import { Morgan } from './shared/morgen';
import globalErrorHandler from './globalErrorHandler/globalErrorHandler';
import { notFound } from './app/middleware/notFound';
import { welcome } from './utils/welcome';
import config from './config';
import path from 'path';
import passport from './config/passport';
import setupTimeManagement from './utils/cronJobs';
import getUploadDirectory from './utils/getUploadDirectory';

const app: Application = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
//morgan
app.use(Morgan.successHandler);
app.use(Morgan.errorHandler);

//body parser
app.use(
     cors({
          origin: config.node_env === "production" ? [

               "https://www.web.yogawithjen.life",

          ] : true,
          credentials: true,  // Allow credentials like cookies
     })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration for OAuth
app.use(
     session({
          secret: config.express_session as string,
          resave: false,
          saveUninitialized: false,
          cookie: {
               secure: config.node_env === 'production',
               httpOnly: true,
               maxAge: 24 * 60 * 60 * 1000, // 24 hours
          },
     }),
);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

//file retrieve
//file retrieve
const baseUploadDir = getUploadDirectory();
app.use(express.static(baseUploadDir));

//router
app.use('/api/v1', router);
//live response
app.get('/', (req: Request, res: Response) => {
     res.send(welcome());
});

//global error handle
app.use(globalErrorHandler);

//handle not found route;
app.use(notFound);
setupTimeManagement();
export default app;
