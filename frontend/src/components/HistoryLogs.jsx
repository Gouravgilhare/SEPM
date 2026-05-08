export default function HistoryLogs({ history, onClear, onDownloadCsv }) {
  return (
    <div id="historySection" className="card">
      <div className="card-header">
        <h2>Activity History Logs</h2>
        <div className="header-actions">
          <button className="secondary-btn" type="button" onClick={onDownloadCsv} disabled={!history.length}>
            <i className="fas fa-file-csv"></i> CSV
          </button>
          <button className="stop-btn" type="button" onClick={onClear} disabled={!history.length}>
            <i className="fas fa-broom"></i> Clear
          </button>
        </div>
      </div>

      <div className="history-box">
        {history.length === 0 ? (
          <p className="muted">No activity yet.</p>
        ) : (
          history.map((h, idx) => (
            <div key={idx} className="history-item">
              <strong>{h.name}</strong>
              <div className="history-time">{h.time}</div>
              <div>Confidence: {h.confidence}%</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
