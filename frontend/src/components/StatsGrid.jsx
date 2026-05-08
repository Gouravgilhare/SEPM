export default function StatsGrid({ framesProcessed, activitiesDetected, confidenceScore }) {
  return (
    <div id="statsSection" className="stats-grid">
      <div className="stat-card">
        <h3>Frames</h3>
        <span>{framesProcessed}</span>
      </div>
      <div className="stat-card">
        <h3>Activities</h3>
        <span>{activitiesDetected}</span>
      </div>
      <div className="stat-card">
        <h3>Confidence</h3>
        <span>{confidenceScore}</span>
      </div>
    </div>
  );
}
