import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import { UserController } from './user.controller';
import { UserValidation } from './user.validation';
import auth from '../../middleware/auth';
import fileUploadHandler from '../../middleware/fileUploadHandler';
import validateRequest from '../../middleware/validateRequest';
import parseFileData from '../../middleware/parseFileData';
import { FOLDER_NAMES } from '../../../enums/files';
const router = express.Router();

router
     .route('/profile')
     .get(auth(USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN, USER_ROLES.USER), UserController.getUserProfile)
     .patch(
          auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.USER),
          fileUploadHandler(),
          parseFileData(
               { fieldName: FOLDER_NAMES.IMAGE, forceMultiple: true },
               { fieldName: FOLDER_NAMES.PERSONALITY_IMAGE, forceSingle: true },
               { fieldName: FOLDER_NAMES.BODY_IMAGE, forceSingle: true },
               { fieldName: FOLDER_NAMES.HEAD_SHOT_IMAGE, forceSingle: true },
          ),
          validateRequest(UserValidation.updateUserZodSchema),
          UserController.updateProfile,
     );

router.route('/').post(validateRequest(UserValidation.createUserZodSchema), UserController.createUser);
// Complete profile (requires authentication)
router.post(
     '/complete-profile',
     auth(USER_ROLES.USER),
     fileUploadHandler(),
     parseFileData(
          { fieldName: FOLDER_NAMES.IMAGE, forceMultiple: true },
          { fieldName: FOLDER_NAMES.PERSONALITY_IMAGE, forceSingle: true },
          { fieldName: FOLDER_NAMES.BODY_IMAGE, forceSingle: true },
          { fieldName: FOLDER_NAMES.HEAD_SHOT_IMAGE, forceSingle: true },
     ),
     validateRequest(UserValidation.createUserZodSchema),
     UserController.completeProfile
);
// User update routes
router.route('/update-details').patch(
     auth(USER_ROLES.USER, USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN),
     validateRequest(UserValidation.updateUserDetailsZodSchema),
     UserController.updateUserDetails
);

router.route('/update-location').patch(
     auth(USER_ROLES.USER, USER_ROLES.ADMIN, USER_ROLES.SUPER_ADMIN),
     validateRequest(UserValidation.updateLocationZodSchema),
     UserController.updateUserLocation
);

// User search and management routes
router.route('/find/id/:id').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.findUserById
);

router.route('/find/email/:email').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.findUserByEmail
);

router.route('/find/google/:googleId').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.findUserByGoogleId
);

router.route('/find/facebook/:facebookId').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.findUserByFacebookId
);

router.route('/all').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.getAllUsers
);

router.route('/role/:role').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.getUsersByRole
);

router.route('/oauth').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.getOAuthUsers
);

router.route('/local').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.getLocalUsers
);

router.route('/search').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.searchUsers
);

router.route('/stats').get(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.getUserStats
);

router.route('/:userId/link-oauth').post(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.linkOAuthAccount
);

router.route('/:userId/unlink-oauth').post(
     auth(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
     UserController.unlinkOAuthAccount
);



export const UserRouter = router;
