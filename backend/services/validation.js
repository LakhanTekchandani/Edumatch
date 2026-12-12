const mongoose = require('mongoose');

function fail(status, message) {
    throw Object.assign(new Error(message), { status });
}

function text(value, label, max = 120, min = 1) {
    if (typeof value === 'string') {
        const cleaned = value.trim();
        if (cleaned.length >= min && cleaned.length <= max) return cleaned;
    }
    fail(400, `Enter a valid ${label}.`);
}

function optionalText(value, label, max) {
    return text(value ?? '', label, max, 0);
}

function email(value) {
    const address = text(value, 'email address', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) fail(400, 'Enter a valid email address.');
    return address;
}

function password(value) {
    if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value) > 72) {
        fail(400, 'Use a password with at least 8 characters and at most 72 bytes.');
    }
    return value;
}

function phone(value) {
    const number = text(value, 'phone number', 24);
    if (!/^\+?[\d ()-]+$/.test(number) || number.replace(/\D/g, '').length < 7) {
        fail(400, 'Enter a valid phone number.');
    }
    return number;
}

function id(value) {
    if (!mongoose.isObjectIdOrHexString(value)) fail(404, 'Record not found.');
    return value;
}

function website(value) {
    const url = optionalText(value, 'website URL', 500);
    if (!url) return '';
    try {
        const parsed = new URL(url);
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) return parsed.href;
    } catch {}
    fail(400, 'Enter a valid HTTPS website URL.');
}

module.exports = { fail, text, optionalText, email, password, phone, id, website };
