const mongoose = require('mongoose');
const router = require('express').Router();
const Review = require('../models/Review');
const Institute = require('../models/Institute');
const Association = require('../models/StudentAssociation');
const OTP = require('../models/OTP');
const Vote = require('../models/HelpfulVote');
const Report = require('../models/ReviewReport');
const Response = require('../models/ReviewResponse');
const { requireAuth, role } = require('../services/auth');
const { associationView } = require('./institute');
const { findInstitute, published, dimensions, requireInstitute, verifiedOnly } = require('../services/institutes');
const { issueCode, consumeCode } = require('../services/otp');
const { fail, id, optionalText, text } = require('../services/validation');

async function reviewViews(reviews, user) {
    const ids = reviews.map(review => review._id);
    if (!ids.length) return [];
    const [responses, counts, votes] = await Promise.all([
        Response.find({ reviewId: { $in: ids } }),
        Vote.aggregate([{ $match: { reviewId: { $in: ids }, isHelpful: true } },
            { $group: { _id: '$reviewId', count: { $sum: 1 } } }]),
        Vote.find({ reviewId: { $in: ids }, studentId: user._id, isHelpful: true }).select('reviewId')
    ]);
    const countByReview = new Map(counts.map(row => [String(row._id), row.count]));
    const responseByReview = new Map(responses.map(row => [String(row.reviewId), row]));
    const voted = new Set(votes.map(row => String(row.reviewId)));
    return reviews.map(review => {
        const response = responseByReview.get(review.id);
        const name = review.studentId?.fullName?.trim().split(/\s+/) ?? [];
        const studentName = name.length > 1 ? `${name[0]} ${name.at(-1)[0]}.` : name[0] ?? 'Verified student';
        return {
            id: review.id, instituteId: String(review.instituteId?._id ?? review.instituteId),
            instituteName: review.instituteId?.name ?? '', studentName,
            studentId: String(review.studentId?._id ?? '') === user.id ? user.id : '',
            courseName: review.courseExam ?? '', examCategory: review.examCategory ?? '', studentBatchYear: review.batchYear ?? '',
            overallRating: review.overallRating ?? null,
            dimensions: Object.fromEntries(dimensions.map(key => [key, review.ratings?.[key] ?? null])),
            writtenReview: review.comment, createdAt: review.createdAt,
            helpfulCount: countByReview.get(review.id) ?? 0, hasVotedHelpful: voted.has(review.id),
            instituteResponse: response && {
                responseText: response.responseText, respondedAt: response.updatedAt, officialRole: response.officialRole ?? 'Institute representative'
            }
        };
    });
}

function loadReviews(query) {
    return Review.find({ ...published, ...query }).populate('studentId', 'fullName').populate('instituteId', 'name')
        .sort({ createdAt: -1 });
}

async function eligibility(user, institute, session) {
    const association = await Association.findOne({
        instituteid: institute._id, studentemail: user.email
    }).session(session ?? null);
    if (!association) return { state: 'no_association_found', reason: 'Ask the institute to add your registered email to its student list.' };
    if (association.status !== 'active') {
        return { state: 'association_inactive', reason: 'Your association with the institute is inactive.' };
    }
    if (await Review.exists({ studentId: user._id, instituteId: institute._id }).session(session ?? null)) {
        return { state: 'review_submitted', reason: 'You already submitted a review for this institute.' };
    }
    return { state: 'eligible_otp_required', association };
}

async function requireEligibility(user, institute, session) {
    const result = await eligibility(user, institute, session);
    if (!result.association) fail(403, result.reason);
    return result.association;
}

function reviewUpdates(body = {}) {
    const rating = value => {
        if (!Number.isInteger(value) || value < 1 || value > 5) fail(400, 'Choose a rating from 1 to 5 for every category.');
        return value;
    };
    return {
        ratings: Object.fromEntries(dimensions.map(key => [key, rating(body.dimensions?.[key])])),
        overallRating: rating(body.overallRating), comment: text(body.writtenReview, 'written review', 5000, 30)
    };
}

async function visibleReview(reviewId) {
    const review = await Review.findOne({ _id: id(reviewId), ...published });
    if (!review) fail(404, 'Review not found.');
    await findInstitute(review.instituteId);
    return review;
}

router.use(requireAuth);
const student = role('student');
const representative = [role('institute'), requireInstitute, verifiedOnly];

router.get('/institute/mine', ...representative, async (req, res) => {
    res.json(await reviewViews(await loadReviews({ instituteId: req.institute._id }), req.user));
});
router.put('/institute/:reviewId/response', ...representative, async (req, res) => {
    const review = await Review.findOne({ _id: id(req.params.reviewId), instituteId: req.institute._id, ...published });
    if (!review) fail(404, 'Review not found.');
    await Response.findOneAndUpdate({ reviewId: review._id }, { $set: {
        instituteId: req.institute._id, responseText: text(req.body?.responseText, 'official response', 3000),
        officialRole: text(req.body?.officialRole, 'representative role')
    } }, { upsert: true, runValidators: true });
    const [view] = await reviewViews(await loadReviews({ _id: review._id }), req.user);
    res.json(view);
});

router.get('/mine', student, async (req, res) => {
    res.json(await reviewViews(await loadReviews({ studentId: req.user._id }), req.user));
});
router.get('/institutes/:id', student, async (req, res) => {
    const institute = await findInstitute(req.params.id);
    res.json(await reviewViews(await loadReviews({ instituteId: institute._id }), req.user));
});
router.get('/institutes/:id/eligibility', student, async (req, res) => {
    const institute = await findInstitute(req.params.id);
    const result = await eligibility(req.user, institute);
    res.json({ ...result, association: result.association && associationView(result.association) });
});
router.post('/institutes/:id/otp', student, async (req, res) => {
    const institute = await findInstitute(req.params.id);
    await requireEligibility(req.user, institute);
    await issueCode(req.user, 'review', institute._id);
    res.sendStatus(204);
});
router.post('/institutes/:id/otp/verify', student, async (req, res) => {
    const institute = await findInstitute(req.params.id);
    await requireEligibility(req.user, institute);
    const reviewGrant = await consumeCode(req.user, 'review', req.body?.code, institute._id);
    res.json({ reviewGrant });
});
router.post('/institutes/:id', student, async (req, res) => {
    const institute = await findInstitute(req.params.id);
    const data = reviewUpdates(req.body);
    const grant = text(req.body?.reviewGrant, 'review verification', 36);
    let created;
    await mongoose.connection.transaction(async session => {
        const association = await requireEligibility(req.user, institute, session);
        const consumed = await OTP.updateOne({
            userId: req.user._id, instituteId: institute._id, purpose: 'review',
            challengeId: grant, used: true, reviewSubmittedAt: { $exists: false }, expiresAt: { $gt: new Date() }
        }, { $set: { reviewSubmittedAt: new Date() } }, { session });
        if (!consumed.modifiedCount) fail(403, 'Verify a new email code before submitting a review.');
        const course = institute.courses.find(entry => entry.courseName.toLowerCase() === association.courseExam.toLowerCase());
        [created] = await Review.create([{
            ...data, studentId: req.user._id, instituteId: institute._id, courseExam: association.courseExam,
            examCategory: course?.examCategory ?? association.courseExam, batchYear: association.batchYear
        }], { session });
    });
    const [view] = await reviewViews(await loadReviews({ _id: created._id }), req.user);
    res.status(201).json(view);
});
router.patch('/:id', student, async (req, res) => {
    const result = await Review.updateOne({ _id: id(req.params.id), studentId: req.user._id, ...published },
        { $set: reviewUpdates(req.body) }, { runValidators: true });
    if (!result.matchedCount) fail(404, 'Review not found.');
    const [view] = await reviewViews(await loadReviews({ _id: req.params.id }), req.user);
    res.json(view);
});
router.delete('/:id', student, async (req, res) => {
    await mongoose.connection.transaction(async session => {
        const review = await Review.findOneAndDelete({ _id: id(req.params.id), studentId: req.user._id }).session(session);
        if (!review) fail(404, 'Review not found.');
        for (const model of [Response, Vote, Report]) await model.deleteMany({ reviewId: review._id }).session(session);
    });
    res.sendStatus(204);
});
router.put('/:id/helpful', student, async (req, res) => {
    const review = await visibleReview(req.params.id);
    const filter = { reviewId: review._id, studentId: req.user._id };
    const helpful = req.body?.helpful;
    if (typeof helpful !== 'boolean') fail(400, 'Choose a valid helpful vote.');
    if (helpful) {
        await Vote.updateOne(filter, { $set: { isHelpful: true } }, { upsert: true });
    } else {
        await Vote.deleteOne(filter);
    }
    const newCount = await Vote.countDocuments({ reviewId: review._id, isHelpful: true });
    res.json({ success: true, newCount, helpful });
});
router.post('/:id/report', student, async (req, res) => {
    const review = await visibleReview(req.params.id);
    const reason = text(req.body?.reason, 'report reason', 120);
    const explanation = optionalText(req.body?.explanation, 'report details', 1500);
    await Report.create({ studentId: req.user._id, reviewId: review._id,
        reason: explanation ? `${reason}: ${explanation}` : reason });
    res.sendStatus(201);
});

module.exports = router;
