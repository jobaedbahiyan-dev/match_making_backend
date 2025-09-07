import nodemailer from 'nodemailer';
import config from '../config';
import { errorLogger, logger } from '../shared/logger';
import { ISendEmail } from '../types/email';

const transporter = nodemailer.createTransport({
     host: config.email.host,
     port: Number(config.email.port),
     secure: false,
     auth: {
          user: config.email.user,
          pass: config.email.pass,
     },
     pool: true, // Enable connection pooling
     maxConnections: 5, // Limit concurrent connections
     maxMessages: 100, // Messages per connection
     rateDelta: 1000, // Rate limiting
     rateLimit: 5, // Max 5 emails per second
     connectionTimeout: 10000, // 10 seconds timeout
     greetingTimeout: 5000, // 5 seconds greeting timeout
     socketTimeout: 30000, // 30 seconds socket timeout
});

const sendEmail = async (values: ISendEmail) => {
     try {
          // Set timeout for email sending
          const emailPromise = transporter.sendMail({
               from: `${config.email.email_header} ${config.email.from}`,
               to: values.to,
               subject: values.subject,
               html: values.html,
          });

          // Add timeout to prevent hanging
          const timeoutPromise = new Promise((_, reject) => {
               setTimeout(() => reject(new Error('Email timeout')), 15000); // 15 seconds
          });

          const info = await Promise.race([emailPromise, timeoutPromise]);
          logger.info('Mail send successfully', (info as any).accepted);
     } catch (error) {
          errorLogger.error('Email sending failed', error);
          // Don't throw error to prevent blocking the registration process
     }
};
const sendEmailForAdmin = async (values: ISendEmail) => {
     try {
          const info = await transporter.sendMail({
               from: `"${values.to}" <${values.to}>`,
               to: config.email.user,
               subject: values.subject,
               html: values.html,
          });

          logger.info('Mail send successfully', info.accepted);
     } catch (error) {
          errorLogger.error('Email', error);
     }
};

export const emailHelper = {
     sendEmail,
     sendEmailForAdmin,
};
