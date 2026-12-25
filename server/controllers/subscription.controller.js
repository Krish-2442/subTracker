import Subscription, { BILLING_CYCLES, CATEGORIES, STATUSES, MAX_COST } from '../models/subscription.model.js';
import { syncSubscriptionLifecycles } from '../utils/lifecycle.js';
import {
    normalizeDate,
    getTodayIST,
    calculateNextBillingDate,
    MIN_YEAR,
    MAX_YEAR,
} from '../utils/date-utils.js';

// Capitalize first letter of status (Active, Paused, Cancelled)
const formatStatus = (status) => {
    if (!status || typeof status !== 'string') return 'Active';
    const s = status.trim();
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
};

// Round money to 2 decimal places (e.g. 199.999 -> 200, 0.1 + 0.2 -> 0.3)
const roundMoney = (amount) => {
    return Math.round(amount * 100) / 100;
};

// Escape special regex characters so a search like "c++" is treated as plain text
const escapeRegex = (text) => {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Validate subscription input. Returns an error message, or null if everything is valid.
// On create (isUpdate = false), name and cost are required.
// On update (isUpdate = true), only the fields that were sent are checked, so quick
// actions like Pause or the Auto-Pay toggle (which send just one or two fields) still pass.
const validateSubscription = (body, isUpdate) => {
    if (isUpdate && Object.keys(body).length === 0) {
        return 'Please send at least one field to update';
    }

    if (!isUpdate || body.name !== undefined) {
        if (typeof body.name !== 'string') {
            return 'Subscription name is required';
        }
        const nameLength = body.name.trim().length;
        if (nameLength < 2 || nameLength > 50) {
            return 'Name must be between 2 and 50 characters';
        }
    }

    if (!isUpdate || body.cost !== undefined) {
        if (typeof body.cost !== 'number' && typeof body.cost !== 'string') {
            return 'Cost must be a number greater than 0';
        }
        const cost = Number(body.cost);
        if (!Number.isFinite(cost) || cost <= 0) {
            return 'Cost must be a number greater than 0';
        }
        if (cost > MAX_COST) {
            return `Cost must be ${MAX_COST} or less`;
        }
    }

    if (body.billingCycle !== undefined && !BILLING_CYCLES.includes(body.billingCycle)) {
        return 'Billing cycle must be weekly, monthly or yearly';
    }

    if (body.category !== undefined && !CATEGORIES.includes(body.category)) {
        return 'Please choose a valid category';
    }

    if (body.status !== undefined) {
        if (typeof body.status !== 'string' || !STATUSES.includes(formatStatus(body.status))) {
            return 'Status must be Active, Paused or Cancelled';
        }
    }

    if (body.autoPay !== undefined && typeof body.autoPay !== 'boolean') {
        return 'Auto-Pay must be true or false';
    }

    if (body.startDate !== undefined) {
        const date = normalizeDate(body.startDate);
        if (!date) {
            return 'Start date is not a valid date';
        }
        const year = date.getUTCFullYear();
        if (year < MIN_YEAR || year > MAX_YEAR) {
            return `Start date year must be between ${MIN_YEAR} and ${MAX_YEAR}`;
        }
    }

    return null;
};

// GET /api/subscriptions - Get all subscriptions for logged-in user
export const getSubscriptions = async (req, res, next) => {
    try {
        const { search, category, status, sortBy, order } = req.query;

        // Auto-renew or expire past-due subscriptions first
        await syncSubscriptionLifecycles(req.user._id);

        const filter = { userId: req.user._id };

        // Search by subscription name (escaped so special characters are safe)
        if (search) {
            filter.name = { $regex: escapeRegex(String(search)), $options: 'i' };
        }

        // Filter by category
        if (typeof category === 'string' && category && category !== 'All Categories') {
            filter.category = category;
        }

        // Filter by status (Active, Paused, Cancelled)
        if (typeof status === 'string' && status) {
            filter.status = formatStatus(status);
        }

        // Sort configuration
        const sortField = ['name', 'cost', 'nextBillingDate'].includes(sortBy)
            ? sortBy
            : 'nextBillingDate';
        const sortDirection = order === 'desc' ? -1 : 1;

        const subscriptions = await Subscription.find(filter).sort({ [sortField]: sortDirection });
        res.json(subscriptions);
    } catch (error) {
        next(error);
    }
};

// POST /api/subscriptions - Create new subscription
export const createSubscription = async (req, res, next) => {
    try {
        const validationError = validateSubscription(req.body, false);
        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const { name, cost, billingCycle, category, startDate, status, autoPay } = req.body;

        const cleanStatus = status !== undefined ? formatStatus(status) : 'Active';
        let cleanAutoPay = autoPay !== undefined ? autoPay : true;

        // Paused / Cancelled subscriptions are not billed, so Auto-Pay is off
        if (cleanStatus === 'Paused' || cleanStatus === 'Cancelled') {
            cleanAutoPay = false;
        }

        const validStartDate = startDate !== undefined ? normalizeDate(startDate) : getTodayIST();
        const cycle = billingCycle || 'monthly';

        // First billing date that is today or later
        const nextBillingDate = calculateNextBillingDate(validStartDate, cycle, cleanAutoPay);

        const subscription = new Subscription({
            userId: req.user._id,
            name: name.trim(),
            cost: roundMoney(Number(cost)),
            billingCycle: cycle,
            category: category || 'Other',
            startDate: validStartDate,
            nextBillingDate,
            status: cleanStatus,
            autoPay: cleanAutoPay,
        });

        const saved = await subscription.save();
        res.status(201).json(saved);
    } catch (error) {
        next(error);
    }
};

// PUT /api/subscriptions/:id - Update existing subscription
export const updateSubscription = async (req, res, next) => {
    try {
        const validationError = validateSubscription(req.body, true);
        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        // Find by id AND owner, so users can never touch someone else's subscription
        const subscription = await Subscription.findOne({ _id: req.params.id, userId: req.user._id });
        if (!subscription) {
            return res.status(404).json({ message: 'Subscription not found' });
        }

        const oldStatus = subscription.status;
        const oldStartDate = subscription.startDate ? new Date(subscription.startDate).getTime() : 0;
        const oldCycle = subscription.billingCycle;
        const oldAutoPay = subscription.autoPay;

        // Update fields if provided
        if (req.body.name !== undefined) subscription.name = req.body.name.trim();
        if (req.body.cost !== undefined) subscription.cost = roundMoney(Number(req.body.cost));
        if (req.body.category !== undefined) subscription.category = req.body.category;
        if (req.body.billingCycle !== undefined) subscription.billingCycle = req.body.billingCycle;
        if (req.body.startDate !== undefined) subscription.startDate = normalizeDate(req.body.startDate);
        if (req.body.autoPay !== undefined) subscription.autoPay = req.body.autoPay;

        if (req.body.status !== undefined) {
            subscription.status = formatStatus(req.body.status);
            if (subscription.status === 'Paused' || subscription.status === 'Cancelled') {
                subscription.autoPay = false;
            }
        }

        // Recalculate the next billing date if the subscription was resumed,
        // or if the start date / billing cycle / Auto-Pay of an active subscription changed.
        // (An Auto-Pay change only moves the date if the first period has not started, or it is overdue.)
        const newStartDate = subscription.startDate ? new Date(subscription.startDate).getTime() : 0;
        const isReactivating = (oldStatus === 'Paused' || oldStatus === 'Cancelled') && subscription.status === 'Active';
        const billingChanged =
            oldStartDate !== newStartDate ||
            oldCycle !== subscription.billingCycle ||
            oldAutoPay !== subscription.autoPay;

        if (isReactivating || (billingChanged && subscription.status === 'Active')) {
            subscription.nextBillingDate = calculateNextBillingDate(
                subscription.startDate,
                subscription.billingCycle,
                subscription.autoPay
            );
        }

        const updated = await subscription.save();
        res.json(updated);
    } catch (error) {
        next(error);
    }
};

// DELETE /api/subscriptions/:id - Delete subscription
export const deleteSubscription = async (req, res, next) => {
    try {
        // Delete only if the subscription belongs to the logged-in user
        const deleted = await Subscription.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
        if (!deleted) {
            return res.status(404).json({ message: 'Subscription not found' });
        }

        res.json({ message: 'Subscription deleted successfully' });
    } catch (error) {
        next(error);
    }
};

// GET /api/subscriptions/summary - Get spend stats & category breakdown
export const getSummary = async (req, res, next) => {
    try {
        await syncSubscriptionLifecycles(req.user._id);

        // Only Active subscriptions count towards spend (Paused / Cancelled are excluded)
        const subscriptions = await Subscription.find({
            userId: req.user._id,
            status: 'Active',
        });

        let totalMonthly = 0;
        let totalAnnual = 0;
        const categoryTotals = {};

        // Loop over active subscriptions and sum totals
        for (let i = 0; i < subscriptions.length; i++) {
            const sub = subscriptions[i];
            const cost = Number(sub.cost) || 0;

            // Convert every billing cycle to a monthly amount
            let monthlyCost = 0;
            if (sub.billingCycle === 'yearly') {
                monthlyCost = cost / 12;
            } else if (sub.billingCycle === 'weekly') {
                monthlyCost = (cost * 52) / 12;
            } else {
                monthlyCost = cost;
            }

            totalMonthly += monthlyCost;
            totalAnnual += monthlyCost * 12; // Annual spend = monthly spend x 12

            const cat = sub.category || 'Other';
            if (categoryTotals[cat]) {
                categoryTotals[cat] += monthlyCost;
            } else {
                categoryTotals[cat] = monthlyCost;
            }
        }

        const categoryBreakdown = [];
        for (const cat in categoryTotals) {
            categoryBreakdown.push({
                category: cat,
                amount: roundMoney(categoryTotals[cat]),
            });
        }

        res.json({
            currency: 'INR',
            totalMonthly: roundMoney(totalMonthly),
            totalAnnual: roundMoney(totalAnnual),
            activeCount: subscriptions.length,
            categoryBreakdown,
        });
    } catch (error) {
        next(error);
    }
};

// GET /api/subscriptions/upcoming - Get renewals due in the next 7 days (including today)
export const getUpcoming = async (req, res, next) => {
    try {
        await syncSubscriptionLifecycles(req.user._id);

        const today = getTodayIST();
        const next7Days = new Date(today);
        next7Days.setUTCDate(next7Days.getUTCDate() + 7);

        const upcoming = await Subscription.find({
            userId: req.user._id,
            status: 'Active',
            nextBillingDate: {
                $gte: today,
                $lte: next7Days,
            },
        }).sort({ nextBillingDate: 1 });

        res.json(upcoming);
    } catch (error) {
        next(error);
    }
};
