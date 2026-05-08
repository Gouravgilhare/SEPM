export default function RegisterCard({ onRegister, poseReady, faceReady }) {
  return (
    <div id="registerSection" className="card form-card">
      <h2>User Registration</h2>
      <form onSubmit={onRegister}>
        <input name="name" type="text" placeholder="Enter Name" required />
        <input name="email" type="email" placeholder="Enter Email" required />
        <input name="password" type="password" placeholder="Enter Password" required />
        <button type="submit">Register</button>
      </form>
      <div className="form-hint">
        Pose: {poseReady ? "ready" : "loading"} • Face: {faceReady ? "ready" : "loading"}
      </div>
    </div>
  );
}
