import {Router} from 'express';
import { createUser ,loginUser, resendEmailVerification, verifyEmailAddress,
     ForgotPassword,verifyToken
    ,changePassword ,logout,getAllUsers,updateStatus,updateUserRole,getFavorites,toggleFavorite,getProfile,updateProfile,requestOwnerVerification
    } from './user.controller.js';

import { AdminUserGuard, verifyTokenGuard,AdminGuard  } from '../middleware/guard.js';  
import {
    receiveOwnerIdentityDocument,
    submitOwnerIdentityDocument,
} from "../identity/owner-id-document.controller.js";
import {
    getLiveProfilePhoto,
    receiveProfilePhoto,
    saveLiveProfilePhoto,
} from "./profile-photo.controller.js";
// import ForgotPassword from '../../../frontend/src/components/forgotPassword/index.jsx';
const userRouter = Router();
// @Post //api//user/signup
userRouter.post("/signup", createUser);
userRouter.post("/login", loginUser);
userRouter.post("/verification/resend", resendEmailVerification);
userRouter.post("/verification/confirm", verifyEmailAddress);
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
//@pos //api/user/forgot-password
userRouter.post("/forgot-password", ForgotPassword);
    //@pos //api/user/forgot-password
    userRouter.post("/verify-token", verifyToken);
    // @put //api/user/change-password
    userRouter.put("/change-password", verifyTokenGuard,changePassword);
    // @get  //api/user/session
    userRouter.get("/session", AdminUserGuard, getProfile);
    userRouter.get("/profile", AdminUserGuard, getProfile);
    userRouter.put("/profile", AdminUserGuard, updateProfile);
    userRouter.post("/verification/request", AdminUserGuard, requestOwnerVerification);
    userRouter.get("/favorites", AdminUserGuard, getFavorites);
    userRouter.put("/favorites/:propertyId", AdminUserGuard, toggleFavorite);
 
export default userRouter;