// All billing dates are stored as a calendar date at UTC midnight (e.g. 2026-01-31T00:00:00.000Z).
// This keeps the date the same no matter which timezone the server runs in (Render runs in UTC).
export const TIMEZONE_IST = 'Asia/Kolkata';

// Earliest and latest year we accept for a start date
export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;

// Convert any date input to a calendar date at UTC midnight.
// Returns null if the input is missing or not a valid date.
export const normalizeDate = (dateInput) => {
    if (!dateInput) return null;
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return null;

    // Reject impossible dates like "2026-02-30" (JavaScript would silently turn it into March 2)
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
        const [year, month, day] = dateInput.split('-').map(Number);
        if (d.getUTCFullYear() !== year || d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day) {
            return null;
        }
    }

    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

// Returns today's calendar date in India (IST), stored at UTC midnight.
// 'en-CA' formats the date as "YYYY-MM-DD", the same approach the client uses.
export const getTodayIST = () => {
    const todayString = new Date().toLocaleDateString('en-CA', { timeZone: TIMEZONE_IST });
    return new Date(todayString);
};

// Calculate difference in calendar days between two dates
export const differenceInCalendarDays = (targetDate, baseDate = getTodayIST()) => {
    const target = normalizeDate(targetDate);
    const base = normalizeDate(baseDate);
    const diffMs = target.getTime() - base.getTime();
    return Math.round(diffMs / (1000 * 60 * 60 * 24));
};

// Add billing cycles (weekly, monthly, yearly) to a date.
// For monthly/yearly, the day is clamped to the last day of the target month,
// so Jan 31 + 1 month = Feb 28 (or Feb 29 in a leap year), never Mar 3.
export const addCyclesToDate = (baseDate, billingCycle = 'monthly', cycleCount = 1) => {
    const d = new Date(baseDate);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const day = d.getUTCDate();

    if (billingCycle === 'weekly') {
        return new Date(Date.UTC(year, month, day + cycleCount * 7));
    }

    let targetYear = year;
    let targetMonth = month;

    if (billingCycle === 'yearly') {
        targetYear = year + cycleCount;
    } else {
        // Default to monthly (Date.UTC handles month 12+ by rolling into the next year)
        targetMonth = month + cycleCount;
    }

    // Day 0 of the next month = the last day of the target month
    const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const safeDay = Math.min(day, lastDayOfTargetMonth);

    return new Date(Date.UTC(targetYear, targetMonth, safeDay));
};

// Calculate the next billing date that is today or later.
// - Future start date, Auto-Pay ON: the first bill is on the start date itself.
// - Future start date, Auto-Pay OFF: this date is when access ends, so it is the end of the
//   first period (start + 1 cycle), not the day it starts.
// - Past start date: count whole cycles from the ORIGINAL start date (start + 1, start + 2, ...)
//   until we reach today or later. Counting from the start date (not the previous bill)
//   means a Jan 31 plan goes Feb 28 -> Mar 31 -> Apr 30 with no permanent drift.
export const calculateNextBillingDate = (startDate, billingCycle = 'monthly', autoPay = true) => {
    const today = getTodayIST();
    const start = normalizeDate(startDate) || today;

    if (start > today) {
        return autoPay ? start : addCyclesToDate(start, billingCycle, 1);
    }

    let cycleCount = 1;
    let candidate = addCyclesToDate(start, billingCycle, cycleCount);

    while (candidate < today) {
        cycleCount++;
        candidate = addCyclesToDate(start, billingCycle, cycleCount);
    }

    return candidate;
};
