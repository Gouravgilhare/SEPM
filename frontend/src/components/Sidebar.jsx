export default function Sidebar({ activeMenu, onNav, profileName }) {
  return (
    <aside className="sidebar">
      <div className="profile-card">
        <img src="https://i.pravatar.cc/100" alt="" />
        <h3>{profileName || "Admin User"}</h3>
        <p>AI Monitoring System</p>
      </div>

      <ul className="menu">
        <li className={activeMenu === "dashboard" ? "active" : ""} onClick={() => onNav("dashboard")}>
          <i className="fas fa-home"></i> Dashboard
        </li>
        <li className={activeMenu === "camera" ? "active" : ""} onClick={() => onNav("camera")}>
          <i className="fas fa-video"></i> Live Camera
        </li>
        <li className={activeMenu === "history" ? "active" : ""} onClick={() => onNav("history")}>
          <i className="fas fa-history"></i> Activity Logs
        </li>
        <li className={activeMenu === "reports" ? "active" : ""} onClick={() => onNav("reports")}>
          <i className="fas fa-chart-line"></i> Analytics
        </li>
        <li className={activeMenu === "settings" ? "active" : ""} onClick={() => onNav("settings")}>
          <i className="fas fa-cog"></i> Settings
        </li>
      </ul>
    </aside>
  );
}
