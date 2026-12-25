import mongoose from 'mongoose';
import { calculateNextBillingDate, normalizeDate } from '../utils/date-utils.js';

// Allowed values - exported so the controller validates against the same lists
export const BILLING_CYCLES = ['monthly', 'yearly', 'weekly'];
export const CATEGORIES = [
    'Entertainment',
    'Productivity',
    'Cloud Services',
    'Utilities',
    'Health & Fitness',
    'Other',
];
export const STATUSES = ['Active', 'Paused', 'Cancelled'];
// Upper limit for one payment (₹10 lakh) - stops typos like 99999999 from breaking the totals
export const MAX_COST = 1000000;

const subscriptionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: [true, 'User ID is required'],
        },
        name: {
            type: String,
            required: [true, 'Subscription name is required'],
            trim: true,
            minlength: [2, 'Name must be at least 2 characters'],
            maxlength: [50, 'Name must be 50 characters or less'],
        },
        cost: {
            type: Number,
            required: [true, 'Cost is required'],
            min: [0.01, 'Cost must be greater than 0'],
            max: [MAX_COST, `Cost must be ${MAX_COST} or less`],
        },
        billingCycle: {
            type: String,
            enum: BILLING_CYCLES,
            required: [true, 'Billing cycle is required'],
        },
        category: {
            type: String,
            enum: CATEGORIES,
            required: [true, 'Category is required'],
        },
        startDate: {
            type: Date,
            required: [true, 'Start date is required'],
            set: (v) => {
                if (!v) return v;
                return normalizeDate(v);
            },
        },
        nextBillingDate: {
            type: Date,
            set: (v) => {
                if (!v) return v;
                return normalizeDate(v);
            },
        },
        status: {
            type: String,
            enum: STATUSES,
            default: 'Active',
            set: (v) => {
                if (typeof v !== 'string') return v;
                const normalized = v.trim();
                return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
            },
        },
        autoPay: {
            type: Boolean,
            default: true,
        },
        lastReminderSentForDate: {
            type: Date,
            default: null,
        },
        lastReminderDaysLeft: {
            type: Number,
            default: null,
        },
        // Auto-Pay value when the last reminder was sent ("will be charged" vs "will end")
        lastReminderAutoPay: {
            type: Boolean,
            default: null,
        },
        // When the last reminder email was sent (for debugging / audit only)
        lastNotifiedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// Forget which reminders were sent, so the next billing date gets fresh reminders
const clearReminderState = (sub) => {
    sub.lastReminderSentForDate = null;
    sub.lastReminderDaysLeft = null;
    sub.lastReminderAutoPay = null;
};

subscriptionSchema.pre('save', function () {
    // Paused / Cancelled subscriptions are not billed, so no Auto-Pay and no reminders.
    // The reminder state is kept, so Pause -> Resume does not send the same reminder again.
    if (this.status === 'Paused' || this.status === 'Cancelled') {
        this.autoPay = false;
        return;
    }

    if (!this.nextBillingDate) {
        this.nextBillingDate = calculateNextBillingDate(this.startDate, this.billingCycle, this.autoPay);
        clearReminderState(this);
    } else if (this.isModified('nextBillingDate')) {
        // New billing date (renewed, resumed, or start date / cycle edited)
        clearReminderState(this);
    }
});

const Subscription = mongoose.model('Subscription', subscriptionSchema);

export default Subscription;
