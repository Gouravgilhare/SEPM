export default function Navbar({ onNav, darkMode, onToggleDarkMode, backendOnline }) {
  return (
    <nav className="navbar">
      <div className="logo">
        <i className="fas fa-running"></i> Activity Detection
      </div>

      <div className="nav-links">
        <span className={backendOnline ? "status-pill ok" : "status-pill bad"}>
          <span className="dot" />
          {backendOnline ? "Backend: Online" : "Backend: Offline"}
        </span>

        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNav("dashboard");
          }}
        >
          Dashboard
        </a>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNav("reports");
          }}
        >
          Reports
        </a>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNav("history");
          }}
        >
          History
        </a>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNav("settings");
          }}
        >
          Settings
        </a>

        <button className="theme-toggle" type="button" onClick={onToggleDarkMode}>
          <i className={darkMode ? "fas fa-sun" : "fas fa-moon"}></i>
          {darkMode ? "Light" : "Dark"}
        </button>
      </div>
    </nav>
  );
}
