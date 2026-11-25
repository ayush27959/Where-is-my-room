import {Router} from 'express';
import {
    signupWithPhone,
    continueWithGoogle,
    loginWithPhone,
    loginWithEmail,
    requestEmailSignupOtp,
    signupWithVerifiedEmail,
    forgotPassword,
    verifyPasswordResetToken,
    changePassword,
    logout,
    getAllUsers,
    updateStatus,
    updateUserRole,
    getFavorites,
    toggleFavorite,
    getProfile,
    updateProfile,
    requestOwnerVerification,
} from './user.controller.js';

import { AdminUserGuard, AdminGuard, verifyTokenGuard } from '../middleware/guard.js';
import {
    receiveOwnerIdentityDocument,
    submitOwnerIdentityDocument,
} from "../identity/owner-id-document.controller.js";
import {
    getLiveProfilePhoto,
    receiveProfilePhoto,
    saveLiveProfilePhoto,
} from "./profile-photo.controller.js";
const userRouter = Router();
userRouter.post("/phone/signup", signupWithPhone);
userRouter.post("/google/auth", continueWithGoogle);
userRouter.post("/phone/login", loginWithPhone);
userRouter.post("/email/signup/request-otp", requestEmailSignupOtp);
userRouter.post("/email/signup", signupWithVerifiedEmail);
userRouter.post("/email/login", loginWithEmail);
userRouter.post("/forgot-password", forgotPassword);
userRouter.post("/verify-token", verifyPasswordResetToken);
userRouter.put("/change-password", verifyTokenGuard, changePassword);
userRouter.post("/identity-document", AdminUserGuard, receiveOwnerIdentityDocument, submitOwnerIdentityDocument);
userRouter.post("/profile/photo", AdminUserGuard, receiveProfilePhoto, saveLiveProfilePhoto);
userRouter.get("/profile/photo", AdminUserGuard, getLiveProfilePhoto);
// @get /api/user/logout
userRouter.get("/logout", logout);
// route for send user data to user 
userRouter.get("/get",AdminGuard , getAllUsers);
// route for send user data to user status
userRouter.put("/status/:id",AdminGuard , updateStatus);
userRouter.put("/role/:id",AdminGuard , updateUserRole);
userRouter.get("/session", AdminUserGuard, getProfile);
userRouter.get("/profile", AdminUserGuard, getProfile);
userRouter.put("/profile", AdminUserGuard, updateProfile);
userRouter.post("/verification/request", AdminUserGuard, requestOwnerVerification);
userRouter.get("/favorites", AdminUserGuard, getFavorites);
userRouter.put("/favorites/:propertyId", AdminUserGuard, toggleFavorite);
 
export default userRouter;