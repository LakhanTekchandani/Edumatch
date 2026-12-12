require('dotenv').config({ quiet: true });
const express = require('express');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const auth = require('./routes/auth');
const discovery = require('./routes/discovery');
const { router: institute } = require('./routes/institute');
const reviews = require('./routes/reviews');
const shortlist = require('./routes/shortlist');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
    const allowed = (process.env.FRONTEND_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map(origin => origin.trim());
    const origin = req.get('origin');
    res.vary('Origin');
    if (origin && allowed.includes(origin)) {
        res.set('Access-Control-Allow-Origin', origin);
        res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        if (req.method === 'OPTIONS') return res.sendStatus(204);
    }
    next();
});
app.get(['/', '/api/health'], (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
});
app.use(['/api/institute/verification', '/api/institute/profile'], express.json({ limit: '9mb' }));
app.use('/api', express.json({ limit: '128kb' }), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
app.use('/api/auth', auth);
app.use('/api/institutes', discovery);
app.use('/api/institute', institute);
app.use('/api/reviews', reviews);
app.use('/api/shortlist', shortlist);
app.use((req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.code === 11000) return res.status(409).json({ message: 'This record already exists.' });
    if (error.name === 'ValidationError') return res.status(400).json({ message: 'Invalid entry. Check the submitted fields.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'The attachment or request is too large.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request is not valid JSON.' });
    if (error.status) return res.status(error.status).json({ message: error.message });
    console.error('EduMatch API error', error.name);
    res.status(500).json({ message: 'An unexpected error occurred. Try again shortly.' });
});

async function start() {
    if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
        throw new Error('Set JWT_SECRET to a random value of at least 32 bytes.');
    }
    await connectDB();
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    const port = Number(process.env.PORT || 5000);
    app.listen(port, () => console.log(`EduMatch API listening on port ${port}`));
}

if (require.main === module) start().catch(error => {
    console.error('EduMatch could not start:', error.message);
    process.exit(1);
});
module.exports = app;
