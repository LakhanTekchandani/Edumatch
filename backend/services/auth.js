const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { fail } = require('./validation');

function sessionToken(user) {
    return jwt.sign(
        { version: user.tokenVersion ?? 0, purpose: 'session' },
        process.env.JWT_SECRET,
        { subject: String(user._id), algorithm: 'HS256', expiresIn: '7d' }
    );
}

async function requireAuth(req, res, next) {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    let claims;
    try {
        claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        fail(401, 'Log in to continue.');
    }
    if (claims.purpose !== 'session' || !claims.sub) fail(401, 'Log in to continue.');
    const user = await User.findById(claims.sub);
    if (!user?.isEmailVerified || (user.tokenVersion ?? 0) !== claims.version) {
        fail(401, 'Your session expired. Log in again.');
    }
    req.user = user;
    next();
}

function role(expected) {
    return (req, res, next) => {
        if (req.user.role !== expected) fail(403, `This action requires a ${expected} account.`);
        next();
    };
}

module.exports = { requireAuth, role, sessionToken };
