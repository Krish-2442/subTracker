import Subscription from '../models/subscription.model.js';
import { getTodayIST, calculateNextBillingDate } from './date-utils.js';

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
export const normalizeLegacyStatuses = async () => {
    await Subscription.updateMany({ status: 'active' }, { status: 'Active' });
    await Subscription.updateMany({ status: 'paused' }, { status: 'Paused' });
    await Subscription.updateMany({ status: 'cancelled' }, { status: 'Cancelled' });
};

export default syncSubscriptionLifecycles;
