import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url); // Get the current file path
const __dirname = path.dirname(__filename); // Get the directory name of the current file

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

export const PORT = process.env.PORT || 5001;
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const MONGODB_URI = process.env.MONGODB_URI;
// Fail fast: without a secret, anyone could forge login tokens, so never fall back to a default
if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not defined.');
}
export const JWT_SECRET = process.env.JWT_SECRET;
// Accept both names (.env.example uses JWT_EXPIRE)
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || process.env.JWT_EXPIRE || '7d';

export const MAIL_USER = process.env.MAIL_USER || process.env.EMAIL_USER;
export const MAIL_PASSWORD = process.env.MAIL_PASSWORD || process.env.EMAIL_PASS;
export const MAIL_HOST = process.env.MAIL_HOST;
export const MAIL_PORT = Number(process.env.MAIL_PORT || 587);
export const MAIL_SECURE = process.env.MAIL_SECURE === 'true';
export const MAIL_FROM = process.env.MAIL_FROM || (MAIL_USER ? `SubTracker <${MAIL_USER}>` : undefined);

export const BILLING_REMINDER_CRON = process.env.BILLING_REMINDER_CRON || '0 9 * * *';
export const REMINDER_TIME_ZONE = process.env.REMINDER_TIME_ZONE || 'Asia/Kolkata';
// Set DISABLE_REMINDER_JOB=true when developing against a shared database,
// so a local server never emails real users
export const REMINDER_JOB_ENABLED = process.env.DISABLE_REMINDER_JOB !== 'true';
