import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';
import { JWT_SECRET } from '../config/env.js';

export const authorize = async (req, res, next) => {
    let token;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized — no token provided' });
    }

    // Only a bad or expired token is a 401 (the client logs the user out on 401)
    let decoded;
    try {
        decoded = jwt.verify(token, JWT_SECRET);
    } catch {
        return res.status(401).json({ message: 'Not authorized — invalid token' });
    }

    try {
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({ message: 'Not authorized — user no longer exists' });
        }

        req.user = user;
        next();
    } catch (error) {
        // A database problem is a server error, so it must not log the user out
        next(error);
    }
};

export default authorize;