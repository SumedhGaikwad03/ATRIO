// this is a schema for a Note model
// it defines the structure of a note in the database in mongodb using mongoose

import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  user :{
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true, // each note must be associated with a user, so we set required to true
  },
  room :{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Room",
    required: true, // each note must be associated with a room, so we set required to true
  }
});

// compound index speeds up fetching a room's notes sorted newest-first without in-memory sorting
noteSchema.index({ room: 1, createdAt: -1 });
noteSchema.index({ user: 1 });

export default mongoose.model('Note', noteSchema);
