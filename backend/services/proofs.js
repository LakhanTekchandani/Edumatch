const { randomUUID } = require('node:crypto');
const { v2: cloudinary } = require('cloudinary');
const { fail, text } = require('./validation');

const limit = 2 * 1024 * 1024;

function configure() {
    if (!process.env.CLOUDINARY_URL) fail(503, 'Verification document storage is temporarily unavailable.');
    cloudinary.config(true);
}

function parseDocument(file) {
    const name = text(file?.name, 'document name', 180);
    const match = typeof file.data === 'string' && file.data.match(/^data:(application\/pdf|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+=*)$/);
    if (!match || match[2].length > Math.ceil(limit / 3) * 4) fail(400, 'Upload a PDF, JPEG, or PNG up to 2 MB.');
    const bytes = Buffer.from(match[2], 'base64');
    const format = match[1];
    const valid = format === 'application/pdf' ? bytes.subarray(0, 5).toString() === '%PDF-' :
        format === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) :
            bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
    if (!valid || bytes.length > limit) fail(400, 'Upload a PDF, JPEG, or PNG up to 2 MB.');
    return { name, data: file.data, format };
}

async function uploadProofs(rawFiles, instituteId) {
    if (!Array.isArray(rawFiles) || rawFiles.length !== 3) fail(400, 'Attach all three verification documents.');
    const files = rawFiles.map(parseDocument);
    configure();
    const results = await Promise.allSettled(files.map(async file => {
        const extension = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }[file.format];
        const result = await cloudinary.uploader.upload(file.data, {
            resource_type: 'raw', type: 'authenticated', folder: `edumatch/proofs/${instituteId}`,
            public_id: `${randomUUID()}.${extension}`, timeout: 20000
        });
        return { name: file.name, publicId: result.public_id };
    }));
    const uploaded = results.filter(result => result.status === 'fulfilled').map(result => result.value);
    if (uploaded.length !== files.length) {
        await removeProofs(uploaded);
        fail(502, 'Document upload failed. Try again shortly.');
    }
    return uploaded;
}

async function removeProofs(proofs) {
    await Promise.allSettled(proofs.map(file =>
        cloudinary.uploader.destroy(file.publicId, { resource_type: 'raw', type: 'authenticated', timeout: 15000 })
    ));
}

async function uploadPhotos(rawFiles, instituteId) {
    if (!rawFiles?.length) return [];
    if (!Array.isArray(rawFiles) || rawFiles.length > 3) fail(400, 'Upload up to three photos at a time.');
    const photos = rawFiles.map(parseDocument);
    if (photos.some(photo => photo.format === 'application/pdf')) fail(400, 'Upload photos as JPEG or PNG.');
    configure();
    const results = await Promise.allSettled(photos.map(async photo => {
        const result = await cloudinary.uploader.upload(photo.data, {
            resource_type: 'image', folder: `edumatch/photos/${instituteId}`, timeout: 20000
        });
        return { url: result.secure_url, publicId: result.public_id };
    }));
    const uploaded = results.filter(result => result.status === 'fulfilled').map(result => result.value);
    if (uploaded.length !== photos.length) {
        await removePhotos(uploaded);
        fail(502, 'Photo upload failed. Try again shortly.');
    }
    return uploaded;
}

async function removePhotos(photos) {
    await Promise.allSettled(photos.map(photo =>
        cloudinary.uploader.destroy(photo.publicId, { resource_type: 'image', timeout: 15000 })
    ));
}

function proofLink(file) {
    configure();
    return cloudinary.utils.private_download_url(file.publicId, '', {
        resource_type: 'raw', type: 'authenticated', expires_at: Math.floor(Date.now() / 1000) + 600
    });
}

module.exports = { uploadProofs, removeProofs, uploadPhotos, removePhotos, proofLink };
