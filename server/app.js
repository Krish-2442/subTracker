import express from 'express';
import cors from 'cors';
import './config/env.js'; 
import authRoutes from './routes/auth.routes.js';
import subscriptionRoutes from './routes/subscription.routes.js';
import errorMiddleware from './middlewares/error.middleware.js';

const app = express();

app.use(cors());
app.use(express.json());

// Express 5 leaves req.body undefined when no JSON was sent. Use an empty object instead,
// so the controllers answer with a clear 400 message and not a 500 crash.
app.use((req, res, next) => {
    req.body ??= {};
    next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/subscriptions', subscriptionRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Unknown route: answer with JSON instead of Express's default HTML page
app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

app.use(errorMiddleware);

export default app;

