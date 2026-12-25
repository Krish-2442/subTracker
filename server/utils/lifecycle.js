import Subscription, { STATUSES } from '../models/subscription.model.js';
import { getTodayIST, addCyclesToDate, calculateNextBillingDate } from './date-utils.js';

// Synchronize past-due subscriptions.
// Only touches Active subscriptions whose billing date is STRICTLY in the past,
// so a subscription that is due today stays Active for the whole day.
export const syncSubscriptionLifecycles = async (userId = null) => {
    const today = getTodayIST();

    const filter = {
        status: 'Active',
        nextBillingDate: { $lt: today },
    };

    if (userId) {
        filter.userId = userId;
    }

    const subscriptions = await Subscription.find(filter);
    const results = { renewed: 0, cancelled: 0 };

    for (let i = 0; i < subscriptions.length; i++) {
        const sub = subscriptions[i];

        if (sub.autoPay) {
            // AutoPay ON -> renew: move to the next billing date (today or later)
            sub.nextBillingDate = calculateNextBillingDate(sub.startDate, sub.billingCycle);
            await sub.save();
            results.renewed++;
        } else {
            // Older records with a future start date stored the START of the first period here.
            // Move those to the END of that period, so they are not cancelled one day after starting.
            const firstPeriodEnd = addCyclesToDate(sub.startDate, sub.billingCycle, 1);
            if (sub.nextBillingDate < firstPeriodEnd && firstPeriodEnd >= today) {
                sub.nextBillingDate = firstPeriodEnd;
                await sub.save();
                continue;
            }

            // AutoPay OFF -> the paid period has ended, so the subscription expires
            sub.status = 'Cancelled';
            await sub.save();
            results.cancelled++;
        }
    }

    return results;
};

// One-time cleanup: older records may have lowercase statuses ('active').
// Convert them to the proper case so every query can simply use 'Active'.
// Safe to run on every startup - it does nothing once the data is clean.
// Uses the raw MongoDB collection on purpose: Mongoose also runs the status setter on query
// filters, so Subscription.updateMany({ status: 'active' }) would really search for 'Active'.
export const normalizeLegacyStatuses = async () => {
    for (const status of STATUSES) {
        await Subscription.collection.updateMany({ status: status.toLowerCase() }, { $set: { status } });
    }
};

export default syncSubscriptionLifecycles;
