import type { EditingUsersMap, EntityId } from "../../../types/contracts";

/**
 * Determines whether a specific note is currently being edited by another user in the room.
 */
export function isNoteBeingEditedByOther(
  editingUsers: EditingUsersMap | null | undefined,
  noteId: EntityId,
  currentUserId: EntityId | null | undefined
): boolean {
  const editingUserId = editingUsers?.[noteId];
  return Boolean(editingUserId && editingUserId !== currentUserId);
}

export default isNoteBeingEditedByOther;
