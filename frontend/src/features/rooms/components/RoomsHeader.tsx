export interface RoomsHeaderProps {
  username: string;
  roomCount: number;
  onNewRoom: () => void;
  onOpenAccountSettings?: () => void;
  onLogout: () => void;
}

function RoomsHeader({
  username,
  roomCount,
  onNewRoom,
  onOpenAccountSettings,
  onLogout,
}: RoomsHeaderProps) {
  const getGreeting = (): string => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const getInitials = (name: string): string => {
    if (!name) return "?";
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <header className="rooms-header">
      <div className="header-shine" />
      <div className="header-inner">
        <div className="header-left">
          <div className="logo-mark">
            <span>A</span>
          </div>
          <div className="logo-name">
            Atri<em>o</em>
          </div>
          <div
            style={{
              width: "1px",
              height: "32px",
              background: "rgba(228,228,231,0.7)",
              margin: "0 4px",
            }}
          />
          <div className="user-block">
            <div className="user-avatar">{getInitials(username)}</div>
            <div className="user-text">
              <div className="user-greeting">{getGreeting()}</div>
              <div className="user-name">{username || "Guest"}</div>
            </div>
          </div>
        </div>

        <div className="header-center">
          <div className="stat">
            <span className="stat-value">{roomCount}</span>
            <span className="stat-label">Rooms</span>
          </div>
          <div className="stat-divider" />
          <div className="stat">
            <span
              className="stat-value"
              style={{ fontSize: "13px", display: "flex", alignItems: "center" }}
            >
              <span className="status-dot" />
              <span className="status-text">Active</span>
            </span>
            <span className="stat-label">Status</span>
          </div>
        </div>

        <div className="header-right">
          <button type="button" className="btn-primary" onClick={onNewRoom}>
            <span style={{ fontSize: "16px", lineHeight: 1 }}>+</span> New Room
          </button>
          {onOpenAccountSettings && (
            <button
              type="button"
              className="btn-account"
              onClick={onOpenAccountSettings}
            >
              Account
            </button>
          )}
          <button type="button" className="btn-logout" onClick={onLogout}>
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h3M10 11l3-3-3-3M13 8H6"
                stroke="#dc2626"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}

export default RoomsHeader;
