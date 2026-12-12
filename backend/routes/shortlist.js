const router = require('express').Router();
const Shortlist = require('../models/Shortlist');
const { requireAuth, role } = require('../services/auth');
const { findInstitute } = require('../services/institutes');
const { id } = require('../services/validation');

router.use(requireAuth, role('student'));
router.get('/', async (req, res) => {
    const records = await Shortlist.find({ studentId: req.user._id }).sort({ createdAt: 1 })
        .populate({ path: 'instituteId', match: { verificationStatus: 'verified' }, select: '_id' });
    res.json(records.flatMap(record => record.instituteId ? [record.instituteId.id] : []));
});
router.put('/:id', async (req, res) => {
    const institute = await findInstitute(req.params.id);
    const filter = { studentId: req.user._id, instituteId: institute._id };
    await Shortlist.updateOne(filter, { $setOnInsert: filter }, { upsert: true });
    res.sendStatus(204);
});
router.delete('/:id', async (req, res) => {
    await Shortlist.deleteOne({ studentId: req.user._id, instituteId: id(req.params.id) });
    res.sendStatus(204);
});
module.exports = router;
