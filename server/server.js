import { PORT } from './config/env.js'; // must be first
import app from './app.js';
import connectToDatabase from './database/mongodb.js';
import { startBillingReminderJob, runBillingReminderJob } from './jobs/billing-reminder.job.js';
import { normalizeLegacyStatuses } from './utils/lifecycle.js';

const startServer = async () => {
    try {
        await connectToDatabase();
        await normalizeLegacyStatuses();
        startBillingReminderJob();

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);

            // Catch up on reminders that were missed while the server was asleep (Render free tier).
            // Not awaited, so it never delays the server from accepting requests or health checks.
            runBillingReminderJob().catch((error) => {
                console.error('[Reminder] Startup catch-up failed:', error.message);
            });
        });
    } catch (error) {
        console.error('Failed to start server:', error.message);
        process.exit(1);
    }
};

startServer();
