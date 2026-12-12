const mongoose = require("mongoose");

const reviewResponse = new mongoose.Schema({
    reviewId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Review",
        required:true
    },
    instituteId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Institute",
        required:true
    },
    officialRole: String,
    responseText:{
        type:String,
        required:true
    },

}, {timestamps:true})

reviewResponse.index({ reviewId: 1 }, { unique: true });

module.exports=mongoose.model("ReviewResponse",reviewResponse)