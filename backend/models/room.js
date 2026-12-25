import mongoose from "mongoose";

const RoomSchema = new mongoose.Schema({
    name:{
        type:String,
        required:true,
        trim :true
    },
    createdBy:{
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
        required:true
    },
    createdat:{
        type:Date,
        default:Date.now
    }, 
    members :[{
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
    },
],

},

{
    timestamps:true,

}
);
// cascade delete so orphan notes and tasks do not pile up when the last member leaves a room
RoomSchema.pre("findOneAndDelete", async function () {
  const room = await this.model.findOne(this.getFilter());

  if (room) {
    // Note and Task schemas store the workspace reference under "room" (not "roomId")
    await mongoose.model("Note").deleteMany({ room: room._id });
    await mongoose.model("Task").deleteMany({ room: room._id });
  }
});


const Room = mongoose.model("Room",RoomSchema);

export default Room;