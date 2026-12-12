const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Institute = require('../models/Institute');
const { issueCode, consumeCode } = require('../services/otp');
const { requireEmailConfiguration } = require('../services/email');
const { sessionToken } = require('../services/auth');
const { email, fail, password, phone, text } = require('../services/validation');

function accountRole(value) {
    if (value !== 'student' && value !== 'institute') fail(400, 'Select an account type.');
    return value;
}

async function ensureInstitute(user) {
    if (user.role !== 'institute') return null;
    return Institute.findOneAndUpdate(
        { userid: user._id },
        { $setOnInsert: { name: user.fullName, contactEmail: user.email, contactPhone: user.mobileNumber } },
        { upsert: true, returnDocument: 'after' }
    );
}

async function publicAccount(user) {
    const institute = await ensureInstitute(user);
    return { id: user.id, name: user.fullName, email: user.email, mobile: user.mobileNumber,
        role: user.role, instituteId: institute?.id };
}

async function registerUser(req, res) {
    const body = req.body ?? {};
    const address = email(body.email);
    const role = accountRole(body.role);
    const secret = password(body.password);
    const fullName = text(body.fullName, 'name');
    const mobileNumber = phone(body.mobileNumber);
    let user = await User.findOne({ email: address }).select('+passwordHash +password');
    if (user) {
        const hash = user.passwordHash || user.password;
        if (user.role !== role || user.isEmailVerified || !hash || !await bcrypt.compare(secret, hash)) {
            fail(409, 'This account already exists. Log in or recover your password.');
        }
    } else {
        user = await User.create({ fullName, email: address, role, mobileNumber,
            passwordHash: await bcrypt.hash(secret, 12) });
    }
    await ensureInstitute(user);
    await issueCode(user, 'registration');
    res.status(202).json({ purpose: 'registration' });
}

async function loginUser(req, res) {
    const body = req.body ?? {};
    const address = email(body.email);
    const role = accountRole(body.role);
    const secret = body.password;
    if (typeof secret !== 'string' || !secret || Buffer.byteLength(secret) > 72) fail(400, 'Enter your password.');
    const user = await User.findOne({ email: address }).select('+passwordHash +password');
    const hash = user?.passwordHash || user?.password;
    if (!hash || user.role !== role || !await bcrypt.compare(secret, hash)) {
        fail(401, 'Email, password, or account type is incorrect.');
    }
    const purpose = user.isEmailVerified ? 'login' : 'registration';
    await issueCode(user, purpose);
    res.status(202).json({ purpose });
}

async function verifyOTP(req, res) {
    const body = req.body ?? {};
    const address = email(body.email);
    const { purpose, code } = body;
    if (!['registration', 'login'].includes(purpose)) fail(400, 'Select a valid verification purpose.');
    const user = await User.findOne({ email: address });
    if (!user || (purpose === 'login' && !user.isEmailVerified)) fail(400, 'Code is invalid or expired.');
    await consumeCode(user, purpose, code);
    if (purpose === 'registration' && !user.isEmailVerified) {
        user.isEmailVerified = true;
        await user.save();
    }
    res.json({ user: await publicAccount(user), token: sessionToken(user) });
}

async function requestReset(req, res) {
    const address = email(req.body?.email);
    requireEmailConfiguration();
    const user = await User.findOne({ email: address, isEmailVerified: true });
    if (user) {
        try {
            await issueCode(user, 'reset');
        } catch (error) {
            if (error.status !== 429) console.error('Password reset delivery failed', error.status ?? 500);
        }
    }
    res.status(202).json({ accepted: true });
}

async function resetPassword(req, res) {
    const body = req.body ?? {};
    const secret = password(body.password);
    const user = await User.findOne({ email: email(body.email), isEmailVerified: true });
    if (!user) fail(400, 'Code is invalid or expired.');
    await consumeCode(user, 'reset', body.code);
    await User.updateOne({ _id: user._id }, {
        $set: { passwordHash: await bcrypt.hash(secret, 12) },
        $unset: { password: '' },
        $inc: { tokenVersion: 1 }
    });
    res.json({ success: true });
}

async function getSession(req, res) {
    res.json(await publicAccount(req.user));
}

async function updateAccount(req, res) {
    req.user.fullName = text(req.body?.name, 'name');
    req.user.mobileNumber = phone(req.body?.mobile);
    await req.user.save();
    res.json(await publicAccount(req.user));
}

module.exports = { registerUser, loginUser, verifyOTP, requestReset, resetPassword, getSession, updateAccount };
