import { useEffect, useMemo, useRef, useState } from "react";
import * as faceapi from "face-api.js";

import { api, API_BASE } from "./api";
import { useAppStore } from "./store/useAppStore";

import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import RegisterCard from "./components/RegisterCard";
import CameraCard from "./components/CameraCard";
import StatsGrid from "./components/StatsGrid";
import HistoryLogs from "./components/HistoryLogs";

const FACE_MODEL_URL = "https://justadudewhohacks.github.io/face-api.js/models";

function getPoseDetectionGlobal() {
  const pd = window.poseDetection;
  if (!pd) throw new Error("PoseDetection not loaded (check CDN scripts in index.html)");
  return pd;
}

function detectActivity(keypoints, prev) {
  const nose = keypoints.find((k) => k.name === "nose");
  const leftHip = keypoints.find((k) => k.name === "left_hip");
  const rightHip = keypoints.find((k) => k.name === "right_hip");

  if (!nose || !leftHip || !rightHip) {
    return { name: "Unknown", confidence: 0, nextPrev: prev };
  }

  const hipY = (leftHip.y + rightHip.y) / 2;
  let activity = "Standing";
  let confidence = 85;

  if (prev.previousNoseY != null) {
    const movement = Math.abs(nose.y - prev.previousNoseY);
    if (movement > 20) {
      activity = "Running";
      confidence = 95;
    } else if (movement > 10) {
      activity = "Walking";
      confidence = 90;
    }
  }

  const bodyHeight = hipY - nose.y;
  if (bodyHeight < 150) {
    activity = "Sitting";
    confidence = 92;
  }

  return {
    name: activity,
    confidence,
    nextPrev: { ...prev, previousNoseY: nose.y }
  };
}

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const detectorRef = useRef(null);
  const isRunningRef = useRef(false);
  const frameCountRef = useRef(0);
  const activityCountRef = useRef(0);

  const prevRef = useRef({ previousNoseY: null });
  const faceThrottleRef = useRef({ lastFrame: 0, lastResult: { name: "Unknown", confidence: 0 } });

  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [isRunning, setIsRunning] = useState(false);
  const [poseReady, setPoseReady] = useState(false);
  const [faceReady, setFaceReady] = useState(false);

  const darkMode = useAppStore((s) => s.darkMode);
  const toggleDarkMode = useAppStore((s) => s.toggleDarkMode);

  const users = useAppStore((s) => s.users);
  const faces = useAppStore((s) => s.faces);
  const selectedUser = useAppStore((s) => s.selectedUser);
  const setSelectedUser = useAppStore((s) => s.setSelectedUser);

  const status = useAppStore((s) => s.status);
  const setStatus = useAppStore((s) => s.setStatus);

  const framesProcessed = useAppStore((s) => s.framesProcessed);
  const activitiesDetected = useAppStore((s) => s.activitiesDetected);
  const confidenceScore = useAppStore((s) => s.confidenceScore);
  const activityName = useAppStore((s) => s.activityName);
  const activityConfidence = useAppStore((s) => s.activityConfidence);
  const faceName = useAppStore((s) => s.faceName);
  const faceConfidence = useAppStore((s) => s.faceConfidence);
  const history = useAppStore((s) => s.history);

  const resetCounters = useAppStore((s) => s.resetCounters);
  const setFramesProcessed = useAppStore((s) => s.setFramesProcessed);
  const setActivitiesDetected = useAppStore((s) => s.setActivitiesDetected);
  const setDetectionResult = useAppStore((s) => s.setDetectionResult);
  const addHistoryItem = useAppStore((s) => s.addHistoryItem);

  const refreshUsers = useAppStore((s) => s.refreshUsers);
  const refreshFaces = useAppStore((s) => s.refreshFaces);
  const refreshLogs = useAppStore((s) => s.refreshLogs);
  const registerUser = useAppStore((s) => s.registerUser);
  const enrollFaceApi = useAppStore((s) => s.enrollFace);
  const clearFacesApi = useAppStore((s) => s.clearFaces);

  const canEnroll = isRunning && faceReady && !!selectedUser;

  const faceMatcher = useMemo(() => {
    if (!faceReady) return null;
    const labeled = [];

    for (const user of users) {
      const stored = faces?.[user.email];
      if (!stored || !Array.isArray(stored) || stored.length === 0) continue;
      const descriptors = stored
        .filter((d) => Array.isArray(d) && d.length > 0)
        .map((d) => new Float32Array(d));
      if (descriptors.length === 0) continue;
      labeled.push(new faceapi.LabeledFaceDescriptors(user.email, descriptors));
    }

    if (labeled.length === 0) return null;
    return new faceapi.FaceMatcher(labeled, 0.6);
  }, [faceReady, users, faces]);

  const sections = useMemo(
    () => ({
      dashboard: null,
      camera: "cameraSection",
      history: "historySection",
      reports: "reportsSection",
      settings: "registerSection"
    }),
    []
  );

  function scrollTo(target) {
    if (target === "dashboard") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setActiveMenu("dashboard");
      return;
    }
    const id = sections[target];
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveMenu(target);
  }

  useEffect(() => {
    document.documentElement.classList.toggle("dark", !!darkMode);
  }, [darkMode]);

  useEffect(() => {
    refreshUsers().catch(() => {});
    refreshFaces().catch(() => {});
    refreshLogs(10).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const poseDetection = getPoseDetectionGlobal();
        const model = poseDetection.SupportedModels.MoveNet;
        const detector = await poseDetection.createDetector(model, {
          modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING
        });
        if (cancelled) return;
        detectorRef.current = detector;
        setPoseReady(true);
      } catch (err) {
        if (cancelled) return;
        setPoseReady(false);
        setStatus(`Pose model failed: ${err?.message || err}`);
      }
    })();

    return () => {
      cancelled = true;
      try {
        detectorRef.current?.dispose?.();
      } catch {
        // ignore
      }
    };
  }, [setStatus]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODEL_URL)
        ]);
        if (cancelled) return;
        setFaceReady(true);
      } catch {
        if (cancelled) return;
        setFaceReady(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function onResize() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      if (!video.videoWidth || !video.videoHeight) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    return () => {
      isRunningRef.current = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      const video = videoRef.current;
      if (video) video.srcObject = null;
    };
  }, []);

  async function setupCamera() {
    if (!window.isSecureContext) {
      throw new Error("Camera requires https or http://localhost (not file://)");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 }
    });

    streamRef.current = stream;
    const video = videoRef.current;
    if (!video) throw new Error("Video element missing");
    video.srcObject = stream;

    await new Promise((resolve) => {
      video.onloadedmetadata = () => resolve();
    });

    await video.play();

    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
    }
  }

  function stopCamera() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    const video = videoRef.current;
    if (video) video.srcObject = null;
  }

  function drawKeypoints(keypoints) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const point of keypoints) {
      if ((point.score || 0) < 0.4) continue;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 5, 0, 2 * Math.PI);
      ctx.fillStyle = "red";
      ctx.fill();
    }
  }

  async function detectFace(frameNumber) {
    if (!faceReady || !faceMatcher) {
      return { name: faceReady ? "No enrolled faces" : "Face models not loaded", confidence: 0 };
    }

    if (frameNumber - faceThrottleRef.current.lastFrame < 8) {
      return faceThrottleRef.current.lastResult;
    }
    faceThrottleRef.current.lastFrame = frameNumber;

    const video = videoRef.current;
    if (!video) return { name: "Unknown", confidence: 0 };

    try {
      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection?.descriptor) {
        const r = { name: "No face", confidence: 0 };
        faceThrottleRef.current.lastResult = r;
        return r;
      }

      const best = faceMatcher.findBestMatch(detection.descriptor);
      if (!best || best.label === "unknown") {
        const r = { name: "Unknown", confidence: 0 };
        faceThrottleRef.current.lastResult = r;
        return r;
      }

      const user = users.find((u) => u.email === best.label);
      const displayName = user?.name || best.label;
      const confidence = Math.max(0, Math.round((1 - best.distance) * 100));
      const r = { name: displayName, confidence };
      faceThrottleRef.current.lastResult = r;
      return r;
    } catch {
      const r = { name: "Face error", confidence: 0 };
      faceThrottleRef.current.lastResult = r;
      return r;
    }
  }

  async function loop() {
    if (!isRunningRef.current) return;

    const detector = detectorRef.current;
    const video = videoRef.current;
    if (!detector || !video || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(loop);
      return;
    }

    const poses = await detector.estimatePoses(video);
    frameCountRef.current += 1;
    const frameNumber = frameCountRef.current;
    setFramesProcessed(frameNumber);

    if (poses.length > 0) {
      const pose = poses[0];
      const keypoints = pose.keypoints || [];
      drawKeypoints(keypoints);

      const activity = detectActivity(keypoints, prevRef.current);
      prevRef.current = activity.nextPrev;

      const face = await detectFace(frameNumber);

      activityCountRef.current += 1;
      setActivitiesDetected(activityCountRef.current);
      setDetectionResult({ activity: { name: activity.name, confidence: activity.confidence }, face });
      setStatus("Running");

      const currentHistory = useAppStore.getState().history;
      const last = currentHistory[0];
      if (!last || last.name !== activity.name) {
        const item = { name: activity.name, confidence: activity.confidence, time: new Date().toLocaleString() };
        addHistoryItem(item);
        api
          .createLog({
            activity: item.name,
            confidence: item.confidence,
            faceName: face?.name || "",
            faceConfidence: face?.confidence ?? 0
          })
          .catch(() => {});
      }
    }

    rafRef.current = requestAnimationFrame(loop);
  }

  async function start() {
    try {
      setIsRunning(true);
      isRunningRef.current = true;

      resetCounters();
      frameCountRef.current = 0;
      activityCountRef.current = 0;

      prevRef.current = { previousNoseY: null };
      faceThrottleRef.current = { lastFrame: 0, lastResult: { name: "Unknown", confidence: 0 } };

      if (!streamRef.current) await setupCamera();
      loop();
    } catch (err) {
      setIsRunning(false);
      isRunningRef.current = false;
      setStatus(`Camera error: ${err?.message || err}`);
      stopCamera();
    }
  }

  function stop() {
    setIsRunning(false);
    isRunningRef.current = false;
    stopCamera();
    setStatus("Detection stopped");
  }

  async function onRegister(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);

    const name = String(fd.get("name") || "").trim();
    const email = String(fd.get("email") || "").trim().toLowerCase();
    const password = String(fd.get("password") || "");
    if (!name || !email || !password) return;

    try {
      await registerUser({ name, email });
      form.reset();
      setStatus("User registered. Start camera to enroll face.");
    } catch (err) {
      setStatus(`Register failed: ${err?.message || err}`);
    }
  }

  async function enrollFace() {
    if (!canEnroll) return;
    try {
      const video = videoRef.current;
      if (!video) throw new Error("Video element missing");

      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection?.descriptor) {
        setStatus("No clear face detected. Face the camera and try again.");
        return;
      }

      await enrollFaceApi({ email: selectedUser, descriptor: Array.from(detection.descriptor) });

      const user = users.find((u) => u.email === selectedUser);
      setStatus(`Face enrolled for ${user?.name || selectedUser}.`);
    } catch (err) {
      setStatus(`Enroll failed: ${err?.message || err}`);
    }
  }

  async function clearFaces() {
    const ok = confirm("Remove all enrolled faces from the backend?");
    if (!ok) return;
    try {
      await clearFacesApi();
      setStatus("All enrolled faces cleared.");
    } catch (err) {
      setStatus(`Clear failed: ${err?.message || err}`);
    }
  }

  const profileName = users.find((u) => u.email === selectedUser)?.name;

  return (
    <>
      <Navbar onNav={scrollTo} darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />

      <div className="layout">
        <Sidebar activeMenu={activeMenu} onNav={scrollTo} profileName={profileName} />

        <main className="main-content">
          <RegisterCard onRegister={onRegister} poseReady={poseReady} faceReady={faceReady} />

          <CameraCard
            users={users}
            selectedUser={selectedUser}
            onSelectUser={setSelectedUser}
            onEnrollFace={enrollFace}
            onClearFaces={clearFaces}
            canEnroll={canEnroll}
            onStart={start}
            onStop={stop}
            isRunning={isRunning}
            videoRef={videoRef}
            canvasRef={canvasRef}
            status={status}
            activityName={activityName}
            activityConfidence={activityConfidence}
            faceName={faceName}
            faceConfidence={faceConfidence}
          />

          <StatsGrid
            framesProcessed={framesProcessed}
            activitiesDetected={activitiesDetected}
            confidenceScore={confidenceScore}
          />

          <HistoryLogs history={history} />

          <div id="reportsSection" className="card">
            <div className="card-header">
              <h2>Reports</h2>
            </div>
            <p className="muted">Coming soon: summary charts and downloadable reports.</p>
          </div>

          <div id="settingsSection" className="card">
            <div className="card-header">
              <h2>Settings</h2>
            </div>
            <p className="muted">API base: {API_BASE}</p>
          </div>
        </main>
      </div>

      <footer className="footer">© 2026 Human Activity Detection System | AI Powered Dashboard</footer>
    </>
  );
}
