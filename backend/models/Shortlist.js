const mongoose = require("mongoose");

const shortlist = new mongoose.Schema({
    studentId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },
    instituteId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Institute",
        required:true
    }
},{timestamps:true})

shortlist.index({ studentId: 1, instituteId: 1 }, { unique: true });

module.exports=mongoose.model("Shortlist",shortlist)