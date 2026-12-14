const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const express = require('express');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const auth = require('./routes/auth');
const discovery = require('./routes/discovery');
const { router: institute } = require('./routes/institute');
const reviews = require('./routes/reviews');
const shortlist = require('./routes/shortlist');

const app = express();
let databaseStartup;
let indexesReady = false;

function ensureDatabaseReady() {
    if (databaseStartup) return databaseStartup;
    if (indexesReady && mongoose.connection.readyState === 1) return Promise.resolve();

    databaseStartup = (async () => {
        if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
            throw Object.assign(new Error('Set JWT_SECRET to a random value of at least 32 bytes.'), {
                code: 'INVALID_JWT_SECRET'
            });
        }
        if (mongoose.connection.readyState !== 1) await connectDB();
        if (!indexesReady) {
            await Promise.all(Object.values(mongoose.models).map(model => model.init()));
            indexesReady = true;
        }
    })().finally(() => {
        databaseStartup = undefined;
    });
    return databaseStartup;
}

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
async function requireDatabase(req, res, next) {
    res.set('Cache-Control', 'no-store');
    try {
        await ensureDatabaseReady();
        next();
    } catch (error) {
        const configurationRequired = ['INVALID_JWT_SECRET', 'MISSING_DATABASE_URI'].includes(error.code);
        console.error('EduMatch API initialization failed', configurationRequired ? error.code : error.name);
        const code = configurationRequired ? 'CONFIGURATION_REQUIRED' : 'DATABASE_UNAVAILABLE';
        const message = configurationRequired
            ? 'The EduMatch backend needs configuration before it can accept requests.'
            : 'EduMatch could not connect to its database. Please try again later.';
        res.status(503).json({ status: 'unavailable', code, message });
    }
}
app.get(['/', '/api/health'], requireDatabase, (req, res) => {
    res.json({ status: 'ok' });
});
app.use('/api', requireDatabase);
app.use(['/api/institute/verification', '/api/institute/profile'], express.json({ limit: '9mb' }));
app.use('/api', express.json({ limit: '128kb' }));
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
    await ensureDatabaseReady();
    const port = Number(process.env.PORT || 5000);
    app.listen(port, () => console.log(`EduMatch API listening on port ${port}`));
}

if (require.main === module) start().catch(error => {
    console.error('EduMatch could not start:', error.message);
    process.exit(1);
});
module.exports = app;
