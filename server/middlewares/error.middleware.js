export const errorMiddleware = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';

    // Request body is not valid JSON (thrown by express.json())
    if (err.type === 'entity.parse.failed') {
        statusCode = 400;
        message = 'Request body must be valid JSON';
    }

    // Mongoose schema validation failed (e.g. cost below minimum)
    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors)
            .map((e) => e.message)
            .join(', ');
    }

    // Invalid MongoDB ObjectId in the URL (e.g. /api/subscriptions/abc)
    if (err.name === 'CastError') {
        statusCode = 400;
        message = 'Invalid id';
    }

    // Duplicate unique field (the only unique field is the user's email)
    if (err.code === 11000) {
        statusCode = 409;
        message = 'Email already registered';
    }

    // Unexpected server error: log full details on the server only,
    // and send a generic message so internal details never reach the client
    if (statusCode === 500) {
        console.error(err.stack);
        message = 'Something went wrong. Please try again.';
    }

    res.status(statusCode).json({ message });
};

export const errorHandler = errorMiddleware;

export default errorMiddleware;
