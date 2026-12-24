// Importing moduels 
import express from 'express';
import securityMiddlewares from './shared/middlewares/security.middleware.js';
import mainRouter from './shared/routers/index.router.js';
import errorMiddleware from './shared/middlewares/error.middleware.js';
import notFoundHandler from './shared/middlewares/notfound.middleware.js';
import ApiResponse from './shared/utils/ApiResponse.utils.js';
import asyncHandler from './shared/utils/asynchandler.util.js';
import AuthController from './modules/public/auth/auth.controller.js';

// Function to create express app
function createApp() {

    // creating a express app
    const app = express();

    // Trust Render / reverse-proxy headers for rate-limit & secure cookies
    app.set('trust proxy', 1);

    // applying middlewares
    securityMiddlewares(app);

    // making the health router 
    app.get('/health', (req, res) => {
        return ApiResponse(res, 200, 'Service is running smoothly');
    });

    app.get('/api/health', (req, res) => {
        return res.status(200).json({ status: 'ok' });
    });
    
    // adding the main router
    app.use("/api" ,mainRouter);

    // Support Google OAuth redirect URI configured at /auth/callback
    const authController = new AuthController();
    app.get('/auth/callback', asyncHandler(authController.googleCallbackController));

    // adding the not found handler 
    app.use(notFoundHandler);


    // adding the error middlware
    app.use(errorMiddleware);

    // returning the app
    return app;
}

export default createApp;
