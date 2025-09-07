import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import { AuthController } from './auth.controller';
import { AuthValidation } from './auth.validation';
import validateRequest from '../../middleware/validateRequest';
import auth from '../../middleware/auth';
const router = express.Router();

// Email-only registration
router.post('/register', validateRequest(AuthValidation.createEmailOnlyRegistrationZodSchema), AuthController.emailOnlyRegistration);

// Login route (handles both user OTP and super admin password)
router.post('/login', validateRequest(AuthValidation.createLoginZodSchema), AuthController.login);

// OTP verification route (for users)
router.post('/verify-otp', validateRequest(AuthValidation.createVerifyEmailZodSchema), AuthController.verifyOtp);

// Resend OTP route (for users)
router.post('/resend-otp', validateRequest(AuthValidation.resendOtpValidation), AuthController.resendOtp);

// Complete profile (requires authentication)
router.post('/complete-profile', auth(USER_ROLES.USER), validateRequest(AuthValidation.completeProfileZodSchema), AuthController.completeProfile);

// Super admin password-based routes
router.post('/forget-password', validateRequest(AuthValidation.createForgetPasswordZodSchema), AuthController.forgetPassword);
router.post('/reset-password', validateRequest(AuthValidation.createResetPasswordZodSchema), AuthController.resetPassword);
router.post('/change-password', auth(USER_ROLES.ADMIN, USER_ROLES.USER, USER_ROLES.SUPER_ADMIN), validateRequest(AuthValidation.createChangePasswordZodSchema), AuthController.changePassword);

// Refresh token route
router.post('/refresh-token', AuthController.refreshToken);

// Google OAuth routes
router.get('/google', AuthController.googleAuth);
router.get('/google/callback', AuthController.googleAuthCallback);

// Facebook OAuth routes
router.get('/facebook', AuthController.facebookAuth);
router.get('/facebook/callback', AuthController.facebookAuthCallback);

export const AuthRouter = router;
