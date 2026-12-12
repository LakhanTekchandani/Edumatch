require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Institute = require('../models/Institute');
const Verification = require('../models/InstituteVerification');
const { proofLink } = require('../services/proofs');

async function main() {
    const [action, instituteId, ...remarks] = process.argv.slice(2);
    if (!['list', 'inspect', 'approve', 'reject'].includes(action) ||
        (action !== 'list' && !mongoose.isObjectIdOrHexString(instituteId)) ||
        (action === 'reject' && !remarks.join(' ').trim())) {
        throw new Error('Use list, inspect <id>, approve <id>, or reject <id> <reason>.');
    }
    await connectDB();
    if (action === 'list') {
        const pending = await Institute.find({ verificationStatus: 'pending' }).select('name city createdAt');
        console.table(pending.map(item => ({ id: item.id, name: item.name, city: item.city })));
        return;
    }
    if (action === 'inspect') {
        const [institute, submission] = await Promise.all([
            Institute.findById(instituteId), Verification.findOne({ instituteId })
        ]);
        if (!institute || !submission) throw new Error('Verification submission not found.');
        console.log(JSON.stringify({
            institute: institute.name, city: institute.city, address: institute.location,
            representative: submission.repName, designation: submission.repDesignation,
            email: institute.contactEmail, website: submission.officialWebsite,
            status: institute.verificationStatus,
            proofs: submission.proofs.map(file => ({ name: file.name, expiresInMinutes: 10, url: proofLink(file) }))
        }, null, 2));
        return;
    }
    const approved = action === 'approve';
    await mongoose.connection.transaction(async session => {
        const submitted = await Verification.findOneAndUpdate({ instituteId, status: 'pending' },
            { $set: { status: approved ? 'approved' : 'rejected', reviewedAt: new Date(), adminRemarks: remarks.join(' ') } },
            { session, returnDocument: 'after' });
        if (!submitted) throw new Error('Pending verification submission not found.');
        const updated = await Institute.updateOne({ _id: instituteId, verificationStatus: 'pending' }, { $set: {
            verificationStatus: approved ? 'verified' : 'rejected', website: submitted.officialWebsite
        } }, { session });
        if (!updated.modifiedCount) throw new Error('Institute is no longer pending.');
    });
    console.log(approved ? 'Institute verified.' : 'Institute rejected.');
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
}).finally(() => mongoose.disconnect());
