export default function CameraCard({
  users,
  cameras,
  selectedCameraId,
  onSelectCamera,
  autoStart,
  onToggleAutoStart,
  selectedUser,
  onSelectUser,
  onEnrollFace,
  onClearFaces,
  canEnroll,
  onSnapshot,
  onStart,
  onStop,
  isRunning,
  videoRef,
  canvasRef,
  status,
  activityName,
  activityConfidence,
  faceName,
  faceConfidence
}) {
  return (
    <div id="cameraSection" className="card">
      <div className="card-header">
        <h2>Live Activity Detection</h2>
        <div className="controls">
          <select
            className="control-select"
            value={selectedCameraId}
            onChange={(e) => onSelectCamera(e.target.value)}
            disabled={isRunning}
            title={isRunning ? "Stop camera to change device" : "Select camera"}
          >
            <option value="">Default camera</option>
            {(cameras || []).map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Camera ${String(d.deviceId).slice(-4)}`}
              </option>
            ))}
          </select>

          <select className="control-select" value={selectedUser} onChange={(e) => onSelectUser(e.target.value)}>
            <option value="">Select user…</option>
            {users
              .slice()
              .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
              .map((u) => (
                <option key={u.email} value={u.email}>
                  {u.name} ({u.email})
                </option>
              ))}
          </select>

          <label className="control-toggle" title="Auto-start detection when the page loads">
            <input type="checkbox" checked={!!autoStart} onChange={(e) => onToggleAutoStart(e.target.checked)} />
            Auto-start
          </label>

          <button className="secondary-btn" type="button" onClick={onEnrollFace} disabled={!canEnroll}>
            <i className="fas fa-id-badge"></i> Enroll Face
          </button>

          <button className="secondary-btn" type="button" onClick={onClearFaces}>
            <i className="fas fa-trash"></i> Clear Faces
          </button>

          <button className="secondary-btn" type="button" onClick={onSnapshot} disabled={!isRunning}>
            <i className="fas fa-camera"></i> Snapshot
          </button>

          <button className="start-btn" type="button" onClick={onStart} disabled={isRunning}>
            <i className="fas fa-play"></i> Start
          </button>
          <button className="stop-btn" type="button" onClick={onStop} disabled={!isRunning}>
            <i className="fas fa-stop"></i> Stop
          </button>
        </div>
      </div>

      <div className="video-container">
        <video ref={videoRef} autoPlay muted playsInline />
        <canvas ref={canvasRef} />
      </div>

      <div className="result-box">
        {status === "Running" ? (
          <>
            <h2>{activityName}</h2>
            <p>Activity confidence: {activityConfidence}%</p>
            <div className="result-divider"></div>
            <p>
              <strong>Face:</strong> {faceName}
            </p>
            <p>Face confidence: {faceConfidence}%</p>
          </>
        ) : (
          status
        )}
      </div>
    </div>
  );
}
