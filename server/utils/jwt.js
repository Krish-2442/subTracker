import jwt from 'jsonwebtoken';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config/env.js';

// Create a signed JWT containing the user's id. It expires after JWT_EXPIRES_IN (default 7 days).
// Tokens are verified in middlewares/auth.middleware.js.
export const generateToken = (userId) => {
    return jwt.sign({ id: userId }, JWT_SECRET, {
        expiresIn: JWT_EXPIRES_IN,
    });
};

export default generateToken;
