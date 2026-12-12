const mongoose = require('mongoose');

const studentassociation = new mongoose.Schema({
    Studentid:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
    },
    instituteid:{
        type:mongoose.Schema.Types.ObjectId,
        required:true,
        ref:"Institute",
    },
    studentemail:{
        type:String,
        required:true
    },
    studentName: String,
    courseExam:{
        type:String,
        required:true
    },
    batchYear:{
        type:String,
        required:true
    },
    status:{
        type:String,
        enum:["active","inactive"],
        default:"inactive"
    }
},
{
    timestamps:true
}
)

studentassociation.index({ instituteid: 1, studentemail: 1 }, { unique: true });

module.exports=mongoose.model("StudentAssociation",studentassociation);