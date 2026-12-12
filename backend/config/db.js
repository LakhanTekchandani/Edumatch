const mongoose = require('mongoose');

module.exports = async function connectDB() {
    if (!process.env.MONGO_URI) throw new Error('Set MONGO_URI before starting EduMatch.');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
};
