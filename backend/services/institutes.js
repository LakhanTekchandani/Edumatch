const Institute = require('../models/Institute');
const Review = require('../models/Review');
const { fail, id } = require('./validation');

const dimensions = ['facultyQuality', 'studyMaterial', 'doubtSupport', 'feeTransparency', 'batchManagement', 'valueForMoney'];
const modeNames = { online: 'Online', offline: 'Offline', both: 'Hybrid' };
const published = { status: 'approved' };

function publicInstitute(institute, metrics) {
    return {
        id: String(institute._id),
        slug: String(institute._id),
        name: institute.name,
        tagline: institute.tagline ?? '',
        coverImageUrl: institute.photos?.[0],
        photos: institute.photos ?? [],
        location: { city: institute.city, state: institute.state ?? '', address: institute.location },
        courses: institute.courses?.length ? institute.courses : (institute.examsCourses ?? []).map(course => ({
            courseName: course, examCategory: course, duration: '', approxFee: null, mode: modeNames[institute.mode]
        })),
        facilities: institute.facilities ?? [],
        mode: modeNames[institute.mode] ?? 'Offline',
        batchInfo: institute.batchInfo ?? '',
        batchYears: institute.batchYears ?? [],
        contact: { email: institute.contactEmail ?? '', phone: institute.contactPhone ?? institute.contactInfo ?? '', website: institute.website },
        about: institute.about ?? '',
        verificationStatus: institute.verificationStatus,
        reviewCount: metrics?.count ?? 0,
        overallRating: metrics?.overallRating ?? null,
        dimensionAverages: metrics ? Object.fromEntries(dimensions.map(key => [key, metrics[key] ?? null])) : null
    };
}

async function withMetrics(institutes) {
    if (!institutes.length) return [];
    const group = { _id: '$instituteId', count: { $sum: 1 }, overallRating: { $avg: '$overallRating' } };
    for (const key of dimensions) group[key] = { $avg: `$ratings.${key}` };
    const rows = await Review.aggregate([
        { $match: { ...published, instituteId: { $in: institutes.map(institute => institute._id) } } },
        { $group: group }
    ]);
    const metrics = new Map(rows.map(row => [String(row._id), row]));
    return institutes.map(institute => publicInstitute(institute, metrics.get(String(institute._id))));
}

async function findInstitute(instituteId) {
    const result = await Institute.findOne({ _id: id(instituteId), verificationStatus: 'verified' });
    if (!result) fail(404, 'Institute not found.');
    return result;
}

async function requireInstitute(req, res, next) {
    req.institute = await Institute.findOne({ userid: req.user._id });
    if (!req.institute) fail(404, 'Institute not found.');
    next();
}

function verifiedOnly(req, res, next) {
    if (req.institute.verificationStatus !== 'verified') fail(403, 'Complete institute verification to use this feature.');
    next();
}

module.exports = { dimensions, modeNames, published, withMetrics, findInstitute, requireInstitute, verifiedOnly };
