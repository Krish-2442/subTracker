import nodemailer from 'nodemailer';
import { MAIL_USER, MAIL_PASSWORD, MAIL_HOST, MAIL_PORT, MAIL_SECURE } from './env.js';

let transporter = null;
let warnedMissingCredentials = false;

export const resolveCredentials = () => {
    return {
        user: MAIL_USER,
        pass: MAIL_PASSWORD,
    };
};

export const getTransporter = () => {
    if (transporter) {
        return transporter;
    }

    const { user, pass } = resolveCredentials();

    if (!user || !pass) {
        if (!warnedMissingCredentials) {
            console.warn('[Nodemailer] Email credentials missing in environment.');
            warnedMissingCredentials = true;
        }
        return null;
    }

    const isGmail = !MAIL_HOST && user.endsWith('@gmail.com');

    // Short timeouts so a blocked SMTP port (e.g. Render free tier) fails in seconds instead of minutes
    const timeouts = {
        connectionTimeout: 10000, // 10s to open the connection
        greetingTimeout: 10000, // 10s to receive the server greeting
        socketTimeout: 20000, // 20s of inactivity before giving up
    };

    if (isGmail) {
        transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user, pass },
            ...timeouts,
        });
    } else {
        transporter = nodemailer.createTransport({
            host: MAIL_HOST || 'smtp.gmail.com',
            port: MAIL_PORT,
            secure: MAIL_SECURE,
            auth: { user, pass },
            ...timeouts,
        });
    }

    return transporter;
};

export default getTransporter;
