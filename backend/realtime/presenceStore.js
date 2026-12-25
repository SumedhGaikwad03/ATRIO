// in-memory room presence registry: roomId -> Map(userId -> active socketCount)
// tracks multiple tabs/connections per user for a single-node server.
// if scaling across multiple backend nodes later, swap this Map for @socket.io/redis-adapter + Redis.
const roomOnlineUsers = new Map();

export function addPresence(roomKey, userId) {
  if (!roomOnlineUsers.has(roomKey)) {
    roomOnlineUsers.set(roomKey, new Map());
  }
  const userMap = roomOnlineUsers.get(roomKey);
  const currentCount = userMap.get(userId) || 0;
  userMap.set(userId, currentCount + 1);
}

export function removePresence(roomKey, userId) {
  const userMap = roomOnlineUsers.get(roomKey);
  if (!userMap) return;

  const currentCount = userMap.get(userId) || 0;
  if (currentCount <= 1) {
    userMap.delete(userId);
  } else {
    userMap.set(userId, currentCount - 1);
  }

  // purge empty room entries so memory does not leak over time
  if (userMap.size === 0) {
    roomOnlineUsers.delete(roomKey);
  }
}

export function getOnlineUsers(roomKey) {
  const userMap = roomOnlineUsers.get(roomKey);
  return userMap ? Array.from(userMap.keys()).map((id) => id.toString()) : [];
}
