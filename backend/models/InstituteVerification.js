const mongoose = require("mongoose");

const instituteVerificationSchema = new mongoose.Schema(
    {
        instituteId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Institute",
            required: true,
            unique: true
        },

        documentType: {
            type: String,
        },

        documentUrl: {
            type: String,
        },
        repName: String,
        repDesignation: String,
        officialWebsite: String,
        submittedAt: Date,
        reviewedAt: Date,
        proofs: [{ _id: false, name: String, publicId: String }],

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        adminRemarks: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "InstituteVerification",
    instituteVerificationSchema
);