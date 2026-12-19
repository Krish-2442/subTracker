// Escape text before putting it inside HTML, so a name like "<Netflix & Chill>" can't break the email
export const escapeHtml = (value) => {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

// Same format as the dashboard: ₹1,234.50
export const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(amount) || 0);
};

// Billing dates are stored as a calendar date at UTC midnight, so format them in UTC
// to always show the stored day (e.g. "Saturday, 31 January 2026")
export const formatBillingDate = (date) => {
    return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'UTC',
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }).format(new Date(date));
};

// "today", "tomorrow" or "in 3 days"
export const describeDaysLeft = (daysLeft) => {
    if (daysLeft === 0) return 'today';
    if (daysLeft === 1) return 'tomorrow';
    return `in ${daysLeft} days`;
};

export const generateReminderTemplate = ({ subscription, recipientName, daysUntilBilling }) => {
    const isAutoPay = subscription.autoPay !== false;
    const name = subscription.name;
    const greetingName = recipientName || 'there';
    const cost = formatCurrency(subscription.cost);
    const date = formatBillingDate(subscription.nextBillingDate);
    const when = describeDaysLeft(daysUntilBilling);

    // HTML-safe copies of anything the user typed
    const safeName = escapeHtml(name);
    const safeGreeting = escapeHtml(greetingName);

    let subject = '';
    let heading = '';
    let message = '';
    let messageHtml = '';
    let dateLabel = '';

    if (isAutoPay) {
        subject = `Reminder: ${name} (${cost}) will be charged ${when}`;
        heading = 'Upcoming subscription payment';
        message = `Your ${name} subscription (${cost}) will be charged automatically ${when}, on ${date}.`;
        messageHtml = `Your <strong>${safeName}</strong> subscription (<strong>${cost}</strong>) will be <strong>charged automatically</strong> ${when}, on <strong>${date}</strong>.`;
        dateLabel = 'Billing date';
    } else {
        subject = `${name} ends ${when} - Auto-Pay is OFF`;
        heading = 'Subscription ending soon';
        message = `Auto-Pay is OFF for your ${name} subscription (${cost}), so it will not renew. It ends ${when}, on ${date}. Turn Auto-Pay back on in SubTracker if you want to keep it.`;
        messageHtml = `<strong>Auto-Pay is OFF</strong> for your <strong>${safeName}</strong> subscription (<strong>${cost}</strong>), so it will not renew. It <strong>ends ${when}</strong>, on <strong>${date}</strong>. Turn Auto-Pay back on in SubTracker if you want to keep it.`;
        dateLabel = 'Ends on';
    }

    const html = `
        <div style="background:#f6f7fb;padding:32px;font-family:Arial,sans-serif;color:#1f2937">
            <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
                <h1 style="margin:0 0 16px;font-size:24px">${heading}</h1>
                <p style="line-height:1.6">Hi ${safeGreeting},</p>
                <p style="line-height:1.6">${messageHtml}</p>
                <table style="width:100%;border-collapse:collapse;margin:24px 0">
                    <tr><td style="padding:10px 0;color:#6b7280">Subscription</td><td style="padding:10px 0;text-align:right;font-weight:600">${safeName}</td></tr>
                    <tr><td style="padding:10px 0;color:#6b7280">Cost</td><td style="padding:10px 0;text-align:right;font-weight:600">${cost}</td></tr>
                    <tr><td style="padding:10px 0;color:#6b7280">${dateLabel}</td><td style="padding:10px 0;text-align:right;font-weight:600">${date}</td></tr>
                    <tr><td style="padding:10px 0;color:#6b7280">Auto-Pay</td><td style="padding:10px 0;text-align:right;font-weight:600">${isAutoPay ? 'On' : 'Off'}</td></tr>
                </table>
                <p style="color:#6b7280;line-height:1.6">This is an automated reminder from SubTracker.</p>
            </div>
        </div>`;

    // Plain-text version for email apps that don't show HTML (no escaping needed here)
    const text = [
        `Hi ${greetingName},`,
        '',
        message,
        '',
        `Cost: ${cost}`,
        `${dateLabel}: ${date}`,
        `Auto-Pay: ${isAutoPay ? 'On' : 'Off'}`,
        '',
        'This is an automated reminder from SubTracker.',
    ].join('\n');

    return { subject, text, html };
};
