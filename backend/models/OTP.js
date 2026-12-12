const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
    scope: { type: String, unique: true, sparse: true },
    challengeId: String,
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
    email: String,
    otpHash: { type: String, required: true },
    purpose: { type: String, enum: ['registration', 'login', 'review', 'reset'], required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    issuedAt: Date,
    attempts: { type: Number, default: 0 },
    reviewSubmittedAt: Date,
    used: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('OTP', otpSchema);
