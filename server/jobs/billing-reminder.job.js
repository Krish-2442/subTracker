import cron from 'node-cron'; // cron-job scheduling library for Node.js
import Subscription from '../models/subscription.model.js';
import '../models/user.model.js';
import { sendBillingReminderEmail } from '../utils/send-email.js';
import { getTransporter } from '../config/nodemailer.js';
import { syncSubscriptionLifecycles } from '../utils/lifecycle.js';
import { getTodayIST, differenceInCalendarDays } from '../utils/date-utils.js';
import { BILLING_REMINDER_CRON, REMINDER_TIME_ZONE } from '../config/env.js';

// Which reminder "tier" a subscription is in, based on days left until billing:
// 3-5 days left -> the 5-day reminder, 0-2 days left -> the 2-day reminder, otherwise none.
// Using a range (not an exact day) means a reminder is still sent if the server
// was asleep on the exact day (e.g. Render free tier) and wakes up a day later.
export const getReminderTier = (daysLeft) => {
    if (daysLeft >= 0 && daysLeft <= 2) return 2;
    if (daysLeft >= 3 && daysLeft <= 5) return 5;
    return null;
};

// True if this tier's reminder was already sent for the current billing date.
// This is what prevents duplicate emails when the job runs more than once a day.
export const alreadySentReminder = (sub, tier) => {
    if (sub.lastReminderDaysLeft !== tier) return false;
    if (!sub.lastReminderSentForDate || !sub.nextBillingDate) return false;
    // Auto-Pay was switched since that email, so what it said ("will be charged" / "will end") is
    // now wrong: send a corrected one. null = sent before this field existed, so don't send again.
    if (sub.lastReminderAutoPay != null && sub.lastReminderAutoPay !== sub.autoPay) return false;
    const sentFor = new Date(sub.lastReminderSentForDate).getTime();
    const billingDate = new Date(sub.nextBillingDate).getTime();
    return sentFor === billingDate;
};

// Prevents two runs overlapping (e.g. the startup catch-up and the 9 AM cron at the same time)
let isJobRunning = false;

// Check active subscriptions and send reminder emails
export const runBillingReminderJob = async () => {
    if (isJobRunning) {
        console.log('[Reminder] Job is already running - skipping this run');
        return;
    }
    isJobRunning = true;

    try {
        // 1. Renew or expire past-due subscriptions first
        await syncSubscriptionLifecycles();

        // 2. Without email credentials there is nothing to send
        if (!getTransporter()) {
            console.warn('[Reminder] Email is not configured - skipping reminders');
            return;
        }

        // 3. Fetch all active subscriptions with user details
        const subscriptions = await Subscription.find({ status: 'Active' }).populate('userId', 'name email');
        const today = getTodayIST();

        // 4. Loop over subscriptions and send at most one email per tier per billing date
        for (let i = 0; i < subscriptions.length; i++) {
            const sub = subscriptions[i];
            if (!sub.nextBillingDate || !sub.userId?.email) continue;

            const daysLeft = differenceInCalendarDays(sub.nextBillingDate, today);
            const tier = getReminderTier(daysLeft);

            if (tier === null) continue;
            if (alreadySentReminder(sub, tier)) continue;

            try {
                const info = await sendBillingReminderEmail({
                    user: sub.userId, // populated with name + email
                    subscription: sub,
                    daysUntilBilling: daysLeft,
                });

                // Only mark as sent if the email really went out
                if (!info) continue;

                sub.lastReminderDaysLeft = tier;
                sub.lastReminderSentForDate = sub.nextBillingDate;
                sub.lastReminderAutoPay = sub.autoPay;
                sub.lastNotifiedAt = new Date();
                await sub.save();
                console.log(`[Reminder] Sent to ${sub.userId.email} for "${sub.name}" (${daysLeft} days left)`);
            } catch (err) {
                // One failed email should not stop reminders for other subscriptions
                console.error(`[Reminder Error] Failed for "${sub.name}":`, err.message);
            }
        }
    } finally {
        isJobRunning = false;
    }
};

// Schedule the cron job
export const startBillingReminderJob = () => {
    const schedule = BILLING_REMINDER_CRON || '0 9 * * *';
    const timezone = REMINDER_TIME_ZONE || 'Asia/Kolkata';

    return cron.schedule(
        schedule,
        async () => {
            console.log('Running daily billing reminder job...');
            try {
                await runBillingReminderJob();
            } catch (error) {
                // Catch errors so a failed run never crashes the server
                console.error('[Reminder] Daily job failed:', error.message);
            }
        },
        { timezone }
    );
};

export default startBillingReminderJob;
