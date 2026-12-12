const { randomInt, randomUUID, createHmac, timingSafeEqual } = require('node:crypto');
const OTP = require('../models/OTP');
const { sendCode } = require('./email');
const { fail } = require('./validation');

const lifetime = 5 * 60 * 1000;
const attemptLimit = 5;
const resendDelay = 60 * 1000;

function scopeFor(user, purpose, instituteId) {
    return [String(user._id), purpose, user.tokenVersion ?? 0, ...(instituteId ? [instituteId] : [])].join(':');
}

function hashCode(id, code) {
    return createHmac('sha256', process.env.JWT_SECRET).update(`${id}:${code}`).digest();
}

async function issueCode(user, purpose, instituteId) {
    const scope = scopeFor(user, purpose, instituteId);
    const challengeId = randomUUID();
    const code = String(randomInt(100000, 1000000));
    const now = new Date();
    try {
        await OTP.findOneAndUpdate(
            { scope, issuedAt: { $lte: new Date(now.getTime() - resendDelay) } },
            { $set: {
                scope, challengeId, userId: user._id, email: user.email, purpose, instituteId,
                issuedAt: now, otpHash: hashCode(challengeId, code).toString('hex'),
                expiresAt: new Date(now.getTime() + lifetime), used: false, attempts: 0
            }, $unset: { reviewSubmittedAt: '' } },
            { upsert: true, runValidators: true }
        );
    } catch (error) {
        if (error.code === 11000) fail(429, 'Wait one minute before requesting another code.');
        throw error;
    }

    try {
        await sendCode(user.email, code, purpose);
    } catch (error) {
        await OTP.deleteOne({ scope, challengeId });
        throw error;
    }
}

async function consumeCode(user, purpose, code, instituteId) {
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) fail(400, 'Enter the six-digit email code.');
    const scope = scopeFor(user, purpose, instituteId);
    const challenge = await OTP.findOneAndUpdate(
        { scope, used: false, attempts: { $lt: attemptLimit }, expiresAt: { $gt: new Date() } },
        { $inc: { attempts: 1 } },
        { returnDocument: 'after' }
    );
    if (!challenge || !timingSafeEqual(hashCode(challenge.challengeId, code), Buffer.from(challenge.otpHash, 'hex'))) {
        fail(400, 'Code is invalid or expired. Request a new code if needed.');
    }
    const result = await OTP.updateOne(
        { _id: challenge._id, challengeId: challenge.challengeId, used: false, expiresAt: { $gt: new Date() } },
        { $set: { used: true, ...(purpose === 'review' ? { expiresAt: new Date(Date.now() + 10 * 60 * 1000) } : {}) } }
    );
    if (!result.modifiedCount) fail(400, 'This code is no longer available. Request a new code.');
    return challenge.challengeId;
}

module.exports = { issueCode, consumeCode };
