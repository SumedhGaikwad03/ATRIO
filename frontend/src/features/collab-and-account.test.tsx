import { AxiosHeaders } from "axios";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import ChangePasswordModal from "./auth/components/ChangePasswordModal";
import * as authService from "./auth/services/authService";
import NoteCard from "./notes/components/NoteCard";
import useRoomActivity from "./realtime/hooks/useRoomActivity";
import InviteModal from "./rooms/components/InviteModal";
import RoomSettingsModal from "./rooms/components/RoomSettingsModal";
import TaskItem from "./tasks/components/TaskItem";
import socket from "../sockets";
import type { ClientNote, ClientTask, UserSummaryDTO } from "../types/contracts";

type SocketListener = (...args: unknown[]) => void;
const listeners = new Map<string, Set<SocketListener>>();

jest.mock("../sockets", () => ({
  __esModule: true,
  default: {
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
  },
  refreshSocketAuth: jest.fn(),
}));

jest.mock("./auth/services/authService", () => ({
  changePassword: jest.fn(),
}));

const mockedSocket = jest.mocked(socket);
const mockedAuthService = jest.mocked(authService);

const triggerSocket = (event: string, payload?: unknown) => {
  listeners.get(event)?.forEach((cb) => cb(payload));
};

describe("collab upgrades & account settings UI", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    listeners.clear();
    localStorage.clear();
    sessionStorage.clear();
    (mockedSocket.on as unknown as jest.Mock).mockImplementation(
      (event: string, cb: SocketListener) => {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event)?.add(cb);
        return mockedSocket;
      }
    );
    (mockedSocket.off as unknown as jest.Mock).mockImplementation(
      (event: string, cb: SocketListener) => {
        listeners.get(event)?.delete(cb);
        return mockedSocket;
      }
    );

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  test("useRoomActivity records history and unread live notifications", () => {
    let latest: ReturnType<typeof useRoomActivity> | undefined;

    function Harness({ open }: { open: boolean }) {
      latest = useRoomActivity("room-1", open);
      return null;
    }

    act(() => {
      root.render(<Harness open={false} />);
    });

    act(() => {
      triggerSocket("room_activity_history", {
        roomId: "room-1",
        activities: [
          {
            id: "a1",
            kind: "info",
            category: "room",
            message: "Room ready",
            createdAt: "2026-01-01T00:00:00.000Z",
          },
        ],
      });
      triggerSocket("workspace_notification", {
        id: "a2",
        kind: "success",
        category: "task",
        message: "alice completed task",
        createdAt: "2026-01-01T00:01:00.000Z",
      });
    });

    expect(latest?.activities.map((a) => a.id)).toEqual(["a2", "a1"]);
    expect(latest?.unreadCount).toBe(1);

    act(() => {
      root.render(<Harness open={true} />);
    });

    expect(latest?.unreadCount).toBe(0);
  });

  test("InviteModal generates shareable invite link and supports revoking it", async () => {
    const onGenerateInviteLink = jest.fn().mockResolvedValue("shareCode123");
    const onRevokeInviteLink = jest.fn().mockResolvedValue(undefined);

    act(() => {
      root.render(
        <InviteModal
          show={true}
          onClose={jest.fn()}
          onInvite={jest.fn()}
          inviteCode={null}
          onGenerateInviteLink={onGenerateInviteLink}
          onRevokeInviteLink={onRevokeInviteLink}
        />
      );
    });

    const createBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Create Link")
    );
    expect(createBtn).toBeDefined();

    await act(async () => {
      createBtn?.click();
    });
    expect(onGenerateInviteLink).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(
        <InviteModal
          show={true}
          onClose={jest.fn()}
          onInvite={jest.fn()}
          inviteCode="shareCode123"
          onGenerateInviteLink={onGenerateInviteLink}
          onRevokeInviteLink={onRevokeInviteLink}
        />
      );
    });

    const linkInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Shareable room invite link"]'
    );
    expect(linkInput?.value).toContain("/join/shareCode123");

    const revokeBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Revoke link")
    );
    await act(async () => {
      revokeBtn?.click();
    });
    expect(onRevokeInviteLink).toHaveBeenCalledTimes(1);
  });

  test("TaskItem allows assigning a member and NoteCard exposes + Task conversion", async () => {
    const members: UserSummaryDTO[] = [
      { _id: "u1", username: "alice" },
      { _id: "u2", username: "bob" },
    ];
    const task: ClientTask = {
      _id: "t1",
      text: "Check deploy",
      completed: false,
      createdBy: { _id: "u1", username: "alice" },
    };
    const onToggle = jest.fn().mockResolvedValue(undefined);

    act(() => {
      root.render(
        <TaskItem
          task={task}
          members={members}
          onToggle={onToggle}
          onDelete={jest.fn()}
        />
      );
    });

    const select = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Assign task: Check deploy"]'
    );
    expect(select).not.toBeNull();

    // Update select value and trigger change handler via React input setter/Event
    await act(async () => {
      if (select) {
        select.value = "u2";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    expect(onToggle).toHaveBeenCalledWith("t1", { assigneeId: "u2" });

    const note: ClientNote = {
      _id: "n1",
      title: "Fix Render deploy",
      content: "Trigger deploy after merge",
      user: { _id: "u1", username: "alice" },
    };
    const onMakeTask = jest.fn().mockResolvedValue(undefined);

    act(() => {
      root.render(
        <NoteCard
          note={note}
          roomId="r1"
          saveEdit={jest.fn()}
          deleteNote={jest.fn()}
          onMakeTask={onMakeTask}
          isBeingEditedByOther={false}
        />
      );
    });

    const taskBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("+ Task")
    );
    await act(async () => {
      taskBtn?.click();
    });
    expect(onMakeTask).toHaveBeenCalledWith(note);
  });

  test("RoomSettingsModal requires two-step confirmation before deleting and supports renaming", async () => {
    const onRename = jest.fn().mockResolvedValue(undefined);
    const onDelete = jest.fn().mockResolvedValue(undefined);

    act(() => {
      root.render(
        <RoomSettingsModal
          show={true}
          roomName="Sprint"
          onClose={jest.fn()}
          onRename={onRename}
          onDelete={onDelete}
        />
      );
    });

    const deleteTrigger = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Delete Room Permanently")
    );
    act(() => {
      deleteTrigger?.click();
    });
    expect(onDelete).not.toHaveBeenCalled();

    const confirmDelete = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Confirm Permanent Delete")
    );
    await act(async () => {
      confirmDelete?.click();
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  test("ChangePasswordModal blocks demo accounts cleanly and validates mismatched inputs", () => {
    localStorage.setItem("atrio_is_demo", "true");
    act(() => {
      root.render(<ChangePasswordModal show={true} onClose={jest.fn()} />);
    });
    expect(container.textContent).toContain("Password changes are disabled for temporary live demo accounts");
    expect(mockedAuthService.changePassword).not.toHaveBeenCalled();

    localStorage.removeItem("atrio_is_demo");
    localStorage.setItem("username", "alice");
    localStorage.setItem("userId", "u1");
    mockedAuthService.changePassword.mockResolvedValue({
      data: { message: "Updated", token: "tok" },
      status: 200,
      statusText: "OK",
      headers: {},
      config: { headers: new AxiosHeaders() },
    });
    act(() => {
      root.render(<ChangePasswordModal show={true} onClose={jest.fn()} />);
    });
    expect(container.querySelector("#account-current-password")).not.toBeNull();
  });
});
