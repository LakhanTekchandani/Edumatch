const mongoose = require('mongoose');

module.exports = async function connectDB() {
    const uri = process.env.MONGO_URI?.trim();
    if (!uri) {
        throw Object.assign(new Error('Set MONGO_URI before starting EduMatch.'), {
            code: 'MISSING_DATABASE_URI'
        });
    }
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
};
