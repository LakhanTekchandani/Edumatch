const { fail } = require('./validation');

function requireEmailConfiguration() {
    if (!process.env.BREVO_API_KEY?.trim() || !process.env.BREVO_SENDER_EMAIL?.trim()) {
        fail(503, 'Email delivery is temporarily unavailable.');
    }
}

async function sendCode(address, code, purpose) {
    requireEmailConfiguration();
    const sender = process.env.BREVO_SENDER_EMAIL.trim();

    const subjects = {
        registration: 'Verify your email',
        login: 'Confirm your login',
        review: 'Verify your review eligibility',
        reset: 'Reset your password'
    };
    let response;
    try {
        response = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: { 'api-key': process.env.BREVO_API_KEY.trim(), 'content-type': 'application/json' },
            body: JSON.stringify({
                sender: { name: 'EduMatch', email: sender },
                to: [{ email: address }],
                subject: `EduMatch · ${subjects[purpose]}`,
                textContent: `Your EduMatch verification code is ${code}. It expires in 5 minutes.`
            }),
            signal: AbortSignal.timeout(10000)
        });
    } catch {
        fail(503, 'Email delivery failed. Try again shortly.');
    }
    if (!response.ok) {
        console.error('Brevo email delivery returned', response.status);
        fail(503, 'Email delivery failed. Try again shortly.');
    }
}

module.exports = { sendCode, requireEmailConfiguration };
