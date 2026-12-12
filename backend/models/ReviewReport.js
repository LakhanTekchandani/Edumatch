const mongoose = require("mongoose");

const reviewReportSchema = new mongoose.Schema(
    {
        reviewId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Review",
            required: true
        },

        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        reason: {
            type: String,
            required: true,
            trim: true
        },

        status: {
            type: String,
            enum: ["submitted", "pending", "reviewed", "resolved", "dismissed"],
            default: "submitted"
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

reviewReportSchema.index({ studentId: 1, reviewId: 1 }, { unique: true });

module.exports = mongoose.model("ReviewReport", reviewReportSchema);