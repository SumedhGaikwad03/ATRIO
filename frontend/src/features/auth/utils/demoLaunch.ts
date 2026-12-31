import { disconnectSocket } from "../../../sockets";
import api from "../../../utils/api";
import { markBetaNoticeSeen, setAuthSession } from "../../../utils/storage";
import { startDemo } from "../services/authService";

export async function launchDemoSession(): Promise<string> {
  disconnectSocket();
  const res = await startDemo();
  const data = res.data;

  setAuthSession({
    token: data.token,
    username: data.username,
    userId: data.userId,
    isDemo: true,
    demoRoomId: data.demoRoomId,
    peerSession: data.peerSession,
    storageScope: "local",
  });
  markBetaNoticeSeen();

  return data.demoRoomId;
}

export function warmUpBackend(): void {
  void api.get("/health").catch(() => undefined);
}
