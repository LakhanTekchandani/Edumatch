const router = require('express').Router();
const Institute = require('../models/Institute');
const { findInstitute, withMetrics } = require('../services/institutes');
const { requireAuth, role } = require('../services/auth');

router.use(requireAuth, role('student'));
router.get('/', async (req, res) => {
    const { search, city, examCategory, mode, minFee, maxFee, minRating, batchYear, sortBy } = req.query;
    const lower = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
    const q = lower(search);
    const exam = lower(examCategory);
    const all = await withMetrics(await Institute.find({ verificationStatus: 'verified' }).sort({ name: 1 }));
    const list = all.filter(institute => {
        const fees = institute.courses.filter(course => !exam || lower(course.examCategory) === exam)
            .map(course => course.approxFee).filter(Number.isFinite);
        return (!q || [institute.name, institute.location.city,
            ...institute.courses.flatMap(course => [course.courseName, course.examCategory])].some(value => lower(value).includes(q))) &&
            (!city || lower(institute.location.city) === lower(city)) &&
            (!exam || institute.courses.some(course => lower(course.examCategory) === exam)) &&
            (!mode || institute.mode === mode || (institute.mode === 'Hybrid' && ['Online', 'Offline'].includes(mode))) &&
            ((!minFee && !maxFee) || fees.some(fee => (!minFee || fee >= Number(minFee)) && (!maxFee || fee <= Number(maxFee)))) &&
            (!batchYear || institute.batchYears.includes(batchYear)) &&
            (!minRating || (institute.overallRating !== null && institute.overallRating >= Number(minRating)));
    });
    const fee = (institute, max) => {
        const values = institute.courses.map(course => course.approxFee).filter(Number.isFinite);
        return max ? Math.max(-Infinity, ...values) : Math.min(Infinity, ...values);
    };
    if (sortBy === 'rating') list.sort((a, b) => (b.overallRating ?? 0) - (a.overallRating ?? 0));
    if (sortBy === 'reviews') list.sort((a, b) => b.reviewCount - a.reviewCount);
    if (sortBy === 'fee_asc') list.sort((a, b) => fee(a, false) - fee(b, false));
    if (sortBy === 'fee_desc') list.sort((a, b) => fee(b, true) - fee(a, true));
    res.json(list);
});
router.get('/:id', async (req, res) => {
    const [institute] = await withMetrics([await findInstitute(req.params.id)]);
    res.json(institute);
});

module.exports = router;
