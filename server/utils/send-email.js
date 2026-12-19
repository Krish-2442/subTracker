import { getTransporter } from '../config/nodemailer.js';
import { MAIL_FROM } from '../config/env.js';
import { generateReminderTemplate } from './email-template.js';

// Send one billing reminder email. Returns null if email is not configured.
export const sendBillingReminderEmail = async ({ user, subscription, daysUntilBilling }) => {
    if (!user?.email) return null;

    const transporter = getTransporter();
    if (!transporter) return null;

    const { subject, text, html } = generateReminderTemplate({
        subscription,
        recipientName: user.name,
        daysUntilBilling,
    });

    return await transporter.sendMail({
        from: MAIL_FROM,
        to: user.email,
        subject,
        text,
        html,
    });
};

export default sendBillingReminderEmail;
