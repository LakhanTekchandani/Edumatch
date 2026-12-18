const { fail } = require('./validation');

const subjects = {
    registration: 'Verify your email',
    login: 'Confirm your login',
    review: 'Verify your review eligibility',
    reset: 'Reset your password'
};

function requireEmailConfiguration() {
    if (process.env.RESEND_API_KEY?.trim()) return;
    if (!process.env.BREVO_API_KEY?.trim() || !process.env.BREVO_SENDER_EMAIL?.trim()) {
        fail(503, 'Email delivery is temporarily unavailable.');
    }
}

async function sendCode(address, code, purpose) {
    requireEmailConfiguration();

    const subject = `EduMatch · ${subjects[purpose]}`;
    const text = `Your EduMatch verification code is ${code}. It expires in 5 minutes.`;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const provider = resendKey ? 'Resend' : 'Brevo';
    const payload = resendKey
        ? {
            url: 'https://api.resend.com/emails',
            auth: { Authorization: `Bearer ${resendKey}` },
            body: {
                from: process.env.RESEND_FROM_EMAIL?.trim() || 'EduMatch <onboarding@resend.dev>',
                to: [address],
                subject,
                text
            }
        }
        : {
            url: 'https://api.brevo.com/v3/smtp/email',
            auth: { 'api-key': process.env.BREVO_API_KEY.trim() },
            body: {
                sender: { name: 'EduMatch', email: process.env.BREVO_SENDER_EMAIL.trim() },
                to: [{ email: address }],
                subject,
                textContent: text
            }
        };

    let response;
    try {
        response = await fetch(payload.url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...payload.auth },
            body: JSON.stringify(payload.body),
            signal: AbortSignal.timeout(10000)
        });
    } catch {
        fail(503, 'Email delivery failed. Try again shortly.');
    }
    if (!response.ok) {
        console.error(`${provider} email delivery returned`, response.status);
        fail(503, 'Email delivery failed. Try again shortly.');
    }
}

module.exports = { sendCode, requireEmailConfiguration };
