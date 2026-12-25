import defaultSocket from "../../../sockets";

// standardize on an options object like the other realtime hooks instead of juggling 4 argument shapes
const useNoteEditingRealtime = ({ roomId, socket = defaultSocket }) => {
  const startEditing = (noteId) => {
    socket.emit("note_editing_start", {
      roomId,
      noteId,
    });
  };

  const stopEditing = (noteId) => {
    socket.emit("note_editing_stop", {
      roomId,
      noteId,
    });
  };

  return {
    startEditing,
    stopEditing,
  };
};

export default useNoteEditingRealtime;
