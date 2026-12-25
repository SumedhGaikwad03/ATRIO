// In-memory room presence registry: roomId -> Map(userId -> active socketCount).
// Tracks multiple tabs/connections per user for a single-node server.
const roomOnlineUsers = new Map<string, Map<string, number>>();

export function addPresence(roomKey: string, userId: string): void {
  let userMap = roomOnlineUsers.get(roomKey);
  if (!userMap) {
    userMap = new Map<string, number>();
    roomOnlineUsers.set(roomKey, userMap);
  }
  const currentCount = userMap.get(userId) ?? 0;
  userMap.set(userId, currentCount + 1);
}

export function removePresence(roomKey: string, userId: string): void {
  const userMap = roomOnlineUsers.get(roomKey);
  if (!userMap) return;

  const currentCount = userMap.get(userId) ?? 0;
  if (currentCount <= 1) {
    userMap.delete(userId);
  } else {
    userMap.set(userId, currentCount - 1);
  }

  if (userMap.size === 0) {
    roomOnlineUsers.delete(roomKey);
  }
}

export function getOnlineUsers(roomKey: string): string[] {
  const userMap = roomOnlineUsers.get(roomKey);
  return userMap ? Array.from(userMap.keys()).map((id) => id.toString()) : [];
}

export function clearPresenceStore(): void {
  roomOnlineUsers.clear();
}
