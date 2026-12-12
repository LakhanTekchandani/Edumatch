const router = require('express').Router();
const mongoose = require('mongoose');
const Institute = require('../models/Institute');
const Verification = require('../models/InstituteVerification');
const Association = require('../models/StudentAssociation');
const User = require('../models/User');
const { requireAuth, role } = require('../services/auth');
const { withMetrics, requireInstitute, verifiedOnly, modeNames } = require('../services/institutes');
const { uploadProofs, removeProofs, uploadPhotos, removePhotos } = require('../services/proofs');
const { email, fail, id, optionalText, phone, text, website } = require('../services/validation');

function verificationView(doc, institute) {
    if (!doc) return null;
    return {
        id: doc.id, instituteId: institute.id, repName: doc.repName, repDesignation: doc.repDesignation,
        officialWebsite: doc.officialWebsite, submittedAt: doc.submittedAt ?? doc.createdAt,
        status: institute.verificationStatus, rejectionReason: doc.adminRemarks,
        repIdProofName: doc.proofs[0]?.name, addressProofName: doc.proofs[1]?.name, businessRegName: doc.proofs[2]?.name
    };
}

function associationView(association) {
    return { id: association.id, instituteId: String(association.instituteid), studentEmail: association.studentemail,
        studentName: association.studentName, courseName: association.courseExam,
        batchYear: association.batchYear, status: association.status, addedAt: association.createdAt };
}

function batchYear(value) {
    const year = text(value, 'batch year', 9);
    const match = year.match(/^(20\d{2})(?:-(20\d{2}))?$/);
    if (!match || (match[2] && Number(match[2]) < Number(match[1]))) {
        fail(400, 'Use a year or year range such as 2025 or 2025-2026.');
    }
    return year;
}

function mode(value) {
    const key = Object.keys(modeNames).find(item => modeNames[item] === value);
    if (!key) fail(400, 'Choose an instruction mode.');
    return key;
}

function list(value, label, map, max = 30) {
    if (!Array.isArray(value) || value.length > max) fail(400, `Enter a valid ${label} list.`);
    return value.map(map);
}

router.use(requireAuth, role('institute'), requireInstitute);
router.get('/profile', async (req, res) => {
    const [profile] = await withMetrics([req.institute]);
    res.json(profile);
});
router.get('/verification', async (req, res) => {
    res.json(verificationView(await Verification.findOne({ instituteId: req.institute._id }), req.institute));
});
router.post('/verification', async (req, res) => {
    const { institute } = req;
    if (!['unverified', 'rejected'].includes(institute.verificationStatus)) {
        fail(409, 'This institute already has a verification decision or request in progress.');
    }
    const body = req.body ?? {};
    const fields = {
        repName: text(body.repName, 'representative name'),
        repDesignation: text(body.repDesignation, 'representative designation'),
        officialWebsite: website(body.officialWebsite),
        submittedAt: new Date()
    };
    const profile = {
        city: text(body.city, 'city'), location: text(body.address, 'institute address', 300),
        state: text(body.state, 'state'), mode: mode(body.mode)
    };
    const proofs = await uploadProofs(body.proofs, institute.id);
    let submitted;
    let oldProofs;
    try {
        await mongoose.connection.transaction(async session => {
            const result = await Institute.updateOne(
                { _id: institute._id, verificationStatus: { $in: ['unverified', 'rejected'] } },
                { $set: { ...profile, verificationStatus: 'pending' } }, { session }
            );
            if (!result.modifiedCount) fail(409, 'This institute already has a verification request.');
            const previous = await Verification.findOne({ instituteId: institute._id }).session(session);
            oldProofs = previous?.proofs ?? [];
            submitted = await Verification.findOneAndUpdate(
                { instituteId: institute._id },
                { $set: { ...fields, proofs, status: 'pending', adminRemarks: '' }, $unset: { reviewedAt: '' } },
                { session, upsert: true, returnDocument: 'after', runValidators: true }
            );
        });
    } catch (error) {
        await removeProofs(proofs);
        throw error;
    }
    await removeProofs(oldProofs);
    institute.verificationStatus = 'pending';
    res.status(201).json(verificationView(submitted, institute));
});

router.patch('/profile', verifiedOnly, async (req, res) => {
    const body = req.body ?? {};
    const contact = body.contact ?? {};
    const location = body.location ?? {};
    const courses = list(body.courses, 'course', course => {
        if (!Number.isInteger(course?.approxFee) || course.approxFee < 0 || course.approxFee > 10000000) {
            fail(400, 'Enter an approximate course fee between ₹0 and ₹1 crore.');
        }
        mode(course.mode);
        return {
            courseName: text(course.courseName, 'course name'), examCategory: text(course.examCategory, 'exam category'),
            approxFee: course.approxFee, duration: text(course.duration, 'course duration', 60), mode: course.mode
        };
    });
    const photos = list(body.photos, 'photo', value => website(text(value, 'photo URL', 500)), 8);
    const photoFiles = body.photoFiles ?? [];
    if (!Array.isArray(photoFiles) || photos.length + photoFiles.length > 8) fail(400, 'An institute can show up to eight photos.');
    Object.assign(req.institute, {
        name: text(body.name, 'institute name'), tagline: optionalText(body.tagline, 'tagline', 160),
        about: optionalText(body.about, 'description', 3000), batchInfo: optionalText(body.batchInfo, 'batch information', 1500),
        batchYears: list(body.batchYears, 'batch year', batchYear), mode: mode(body.mode), courses,
        city: text(location.city, 'city'), location: text(location.address, 'address', 300), state: text(location.state, 'state'),
        contactPhone: phone(contact.phone), contactEmail: email(contact.email), website: website(contact.website),
        facilities: list(body.facilities, 'facility', value => text(value, 'facility')),
        photos,
        examsCourses: [...new Set(courses.map(course => course.examCategory))]
    });
    const uploaded = await uploadPhotos(photoFiles, req.institute.id);
    req.institute.photos.push(...uploaded.map(photo => photo.url));
    try {
        await req.institute.save();
    } catch (error) {
        await removePhotos(uploaded);
        throw error;
    }
    const [profile] = await withMetrics([req.institute]);
    res.json(profile);
});

router.get('/associations', verifiedOnly, async (req, res) => {
    const records = await Association.find({ instituteid: req.institute._id }).sort({ createdAt: -1 });
    res.json(records.map(associationView));
});

router.post('/associations', verifiedOnly, async (req, res) => {
    const address = email(req.body?.studentEmail);
    const student = await User.findOne({ email: address, role: 'student' });
    const association = await Association.create({
        instituteid: req.institute._id, Studentid: student?._id, studentemail: address,
        studentName: text(req.body?.studentName, 'student name'), courseExam: text(req.body?.courseName, 'course'),
        batchYear: batchYear(req.body?.batchYear), status: 'active'
    });
    res.status(201).json(associationView(association));
});

router.patch('/associations/:id', verifiedOnly, async (req, res) => {
    const { status, studentName, courseName, batchYear: year } = req.body ?? {};
    const updates = {};
    if (status !== undefined) {
        if (!['active', 'inactive'].includes(status)) fail(400, 'Choose a valid association status.');
        updates.status = status;
    }
    if (studentName !== undefined) updates.studentName = text(studentName, 'student name');
    if (courseName !== undefined) updates.courseExam = text(courseName, 'course');
    if (year !== undefined) updates.batchYear = batchYear(year);
    const record = await Association.findOneAndUpdate({ _id: id(req.params.id), instituteid: req.institute._id },
        { $set: updates }, { returnDocument: 'after', runValidators: true });
    if (!record) fail(404, 'Association not found.');
    res.json(associationView(record));
});

module.exports = { router, associationView };
