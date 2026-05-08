class ActivityDetector {

    constructor() {

        this.video =
            document.getElementById("video");

        this.canvas =
            document.getElementById("canvas");

        this.ctx =
            this.canvas.getContext("2d");

        this.startBtn =
            document.getElementById("startBtn");

        this.stopBtn =
            document.getElementById("stopBtn");

        this.resultBox =
            document.getElementById("resultBox");

        this.historyBox =
            document.getElementById("activityHistory");

        this.framesProcessed = 0;
        this.activitiesDetected = 0;

        this.isRunning = false;

        this.detector = null;

        this.stream = null;
        this.rafId = null;

        this.userSelect = document.getElementById("userSelect");
        this.enrollBtn = document.getElementById("enrollBtn");
        this.clearFacesBtn = document.getElementById("clearFacesBtn");

        this.faceModelsLoaded = false;
        this.faceMatcher = null;
        this.faceLastResult = { name: "Unknown", confidence: 0 };
        this.lastFaceFrame = 0;

        this.storageUsersKey = "had_users";
        this.storageFacesKey = "had_faces";

        this.previousNoseY = null;
        this.previousHipY = null;

        this.init();
    }

    async init() {

        this.wireNavigation();
        this.wireRegistration();
        this.refreshUsersUI();

        await this.loadPoseModel();
        await this.loadFaceModels();

        this.startBtn.addEventListener(
            "click",
            () => this.start()
        );

        this.stopBtn.addEventListener(
            "click",
            () => this.stop()
        );

        this.enrollBtn.addEventListener(
            "click",
            () => this.enrollFaceForSelectedUser()
        );

        this.clearFacesBtn.addEventListener(
            "click",
            () => this.clearAllFaces()
        );

    }

    wireNavigation() {

        const sectionMap = {
            dashboard: null,
            camera: document.getElementById("cameraSection"),
            history: document.getElementById("historySection"),
            reports: document.getElementById("reportsSection"),
            settings: document.getElementById("registerSection")
        };

        const setActiveMenu = (target) => {
            document.querySelectorAll(".menu li").forEach(li => {
                li.classList.toggle("active", li.dataset.target === target);
            });
        };

        const scrollToTarget = (target) => {
            if (target === "dashboard") {
                window.scrollTo({ top: 0, behavior: "smooth" });
                setActiveMenu("dashboard");
                return;
            }

            const el = sectionMap[target];
            if (!el) return;
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            setActiveMenu(target);
        };

        document.querySelectorAll(".nav-links a[data-target]").forEach(a => {
            a.addEventListener("click", (e) => {
                e.preventDefault();
                scrollToTarget(a.dataset.target);
            });
        });

        document.querySelectorAll(".menu li[data-target]").forEach(li => {
            li.addEventListener("click", () => {
                scrollToTarget(li.dataset.target);
            });
        });

    }

    wireRegistration() {

        const form = document.getElementById("registerForm");
        const regName = document.getElementById("regName");
        const regEmail = document.getElementById("regEmail");
        const regPassword = document.getElementById("regPassword");

        form.addEventListener("submit", (e) => {
            e.preventDefault();

            const name = regName.value.trim();
            const email = regEmail.value.trim().toLowerCase();
            const password = regPassword.value;

            if (!name || !email || !password) return;

            const users = this.readUsers();
            const existingIndex = users.findIndex(u => u.email === email);
            const user = {
                id: email,
                name,
                email,
                createdAt: Date.now()
            };

            if (existingIndex >= 0) {
                users[existingIndex] = { ...users[existingIndex], ...user };
            } else {
                users.push(user);
            }

            this.writeUsers(users);
            this.refreshUsersUI(email);

            const profileName = document.querySelector(".profile-card h3");
            if (profileName) profileName.textContent = name;

            regPassword.value = "";
            this.showStatus("User registered. Start camera to enroll face.");
        });

    }

    showStatus(message, kind = "info") {
        const safeMessage = (message || "").toString();
        const prefix = kind === "error" ? "Error: " : "";
        this.resultBox.textContent = `${prefix}${safeMessage}`;
    }

    readUsers() {
        try {
            const raw = localStorage.getItem(this.storageUsersKey);
            const users = raw ? JSON.parse(raw) : [];
            return Array.isArray(users) ? users : [];
        } catch {
            return [];
        }
    }

    writeUsers(users) {
        localStorage.setItem(this.storageUsersKey, JSON.stringify(users));
    }

    readFaces() {
        try {
            const raw = localStorage.getItem(this.storageFacesKey);
            const faces = raw ? JSON.parse(raw) : {};
            return faces && typeof faces === "object" ? faces : {};
        } catch {
            return {};
        }
    }

    writeFaces(faces) {
        localStorage.setItem(this.storageFacesKey, JSON.stringify(faces));
    }

    refreshUsersUI(selectEmail = "") {
        const users = this.readUsers();
        const currentValue = selectEmail || this.userSelect.value;

        this.userSelect.innerHTML = `<option value="">Select user…</option>`;

        users
            .slice()
            .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
            .forEach(u => {
                const opt = document.createElement("option");
                opt.value = u.email;
                opt.textContent = `${u.name} (${u.email})`;
                this.userSelect.appendChild(opt);
            });

        if (currentValue) this.userSelect.value = currentValue;
        this.updateEnrollButtonState();
        this.buildFaceMatcher();
    }

    updateEnrollButtonState() {
        const hasUser = !!this.userSelect.value;
        this.enrollBtn.disabled = !this.isRunning || !hasUser || !this.faceModelsLoaded;
    }

    async setupCamera() {

        if (!window.isSecureContext) {
            throw new Error("Camera requires a secure context. Run this page from http://localhost (e.g., VS Code Live Server), not file://");
        }

        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Camera API not supported in this browser.");
        }

        this.stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: 640,
                height: 480
            }
        });

        this.video.srcObject = this.stream;

        return new Promise((resolve) => {

            this.video.onloadedmetadata = () => {

                this.video.play();

                this.resizeCanvasToVideo();

                resolve();

            };

        });

    }

    resizeCanvasToVideo() {
        const w = this.video.videoWidth || 640;
        const h = this.video.videoHeight || 480;
        this.canvas.width = w;
        this.canvas.height = h;
    }

    async loadPoseModel() {

        const model =
            poseDetection.SupportedModels.MoveNet;

        this.detector =
            await poseDetection.createDetector(
                model,
                {
                    modelType:
                        poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING
                }
            );

        console.log("Pose Model Loaded");

    }

    async loadFaceModels() {
        try {
            if (typeof faceapi === "undefined") {
                this.faceModelsLoaded = false;
                return;
            }

            const MODEL_URL = "https://justadudewhohacks.github.io/face-api.js/models";
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
                faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
                faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
            ]);

            this.faceModelsLoaded = true;
            this.buildFaceMatcher();
            this.updateEnrollButtonState();
            console.log("Face Models Loaded");
        } catch (err) {
            this.faceModelsLoaded = false;
            console.warn("Face model load failed", err);
        }
    }

    buildFaceMatcher() {
        if (!this.faceModelsLoaded || typeof faceapi === "undefined") {
            this.faceMatcher = null;
            return;
        }

        const users = this.readUsers();
        const faces = this.readFaces();

        const labeled = [];
        for (const user of users) {
            const stored = faces[user.email];
            if (!stored || !Array.isArray(stored) || stored.length === 0) continue;
            const descriptors = stored
                .filter(d => Array.isArray(d) && d.length > 0)
                .map(d => new Float32Array(d));
            if (descriptors.length === 0) continue;
            labeled.push(new faceapi.LabeledFaceDescriptors(user.email, descriptors));
        }

        if (labeled.length === 0) {
            this.faceMatcher = null;
            return;
        }

        this.faceMatcher = new faceapi.FaceMatcher(labeled, 0.6);
    }

    start() {

        this.isRunning = true;

        this.previousNoseY = null;
        this.previousHipY = null;

        this.startBtn.disabled = true;
        this.stopBtn.disabled = false;

        this.updateEnrollButtonState();

        if (!this.stream) {
            this.setupCamera()
                .then(() => {
                    this.detect();
                })
                .catch((err) => {
                    this.isRunning = false;
                    this.startBtn.disabled = false;
                    this.stopBtn.disabled = true;
                    this.updateEnrollButtonState();
                    this.showStatus(`Camera error: ${err?.message || err}`, "error");
                });
            return;
        }

        this.detect();

    }

    stop() {

        this.isRunning = false;

        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;

        this.updateEnrollButtonState();

        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }

        if (this.stream) {
            this.stream.getTracks().forEach(t => t.stop());
            this.stream = null;
        }

        this.video.srcObject = null;

        this.resultBox.innerHTML =
            "Detection stopped";

    }

    async detect() {

        if (!this.isRunning) return;

        if (!this.detector) {
            this.showStatus("Pose model not ready yet…");
            this.rafId = requestAnimationFrame(() => this.detect());
            return;
        }

        if (this.video.readyState < 2) {
            this.rafId = requestAnimationFrame(() => this.detect());
            return;
        }

        this.resizeCanvasToVideo();

        const poses =
            await this.detector.estimatePoses(
                this.video
            );

        this.framesProcessed++;

        document.getElementById(
            "framesProcessed"
        ).innerText =
            this.framesProcessed;

        this.ctx.clearRect(
            0,
            0,
            this.canvas.width,
            this.canvas.height
        );

        if (poses.length > 0) {

            const pose = poses[0];

            this.drawKeypoints(
                pose.keypoints
            );

            const activity =
                this.detectActivity(
                    pose.keypoints
                );

            const face = await this.detectFace();

            this.updateUI(activity, face);

        }

        this.rafId = requestAnimationFrame(() => this.detect());

    }

    async detectFace() {

        if (!this.faceModelsLoaded || typeof faceapi === "undefined") {
            return { name: "Face models not loaded", confidence: 0 };
        }

        if (!this.faceMatcher) {
            return { name: "No enrolled faces", confidence: 0 };
        }

        // Throttle face recognition to reduce CPU usage.
        if (this.framesProcessed - this.lastFaceFrame < 8) {
            return this.faceLastResult;
        }

        this.lastFaceFrame = this.framesProcessed;

        try {
            const detection = await faceapi
                .detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withFaceDescriptor();

            if (!detection?.descriptor) {
                this.faceLastResult = { name: "No face", confidence: 0 };
                return this.faceLastResult;
            }

            const best = this.faceMatcher.findBestMatch(detection.descriptor);
            if (!best || best.label === "unknown") {
                this.faceLastResult = { name: "Unknown", confidence: 0 };
                return this.faceLastResult;
            }

            const user = this.readUsers().find(u => u.email === best.label);
            const displayName = user?.name ? user.name : best.label;
            const confidence = Math.max(0, Math.round((1 - best.distance) * 100));
            this.faceLastResult = { name: displayName, confidence };
            return this.faceLastResult;
        } catch {
            this.faceLastResult = { name: "Face error", confidence: 0 };
            return this.faceLastResult;
        }

    }

    detectActivity(keypoints) {

        const nose =
            keypoints.find(
                k => k.name === "nose"
            );

        const leftHip =
            keypoints.find(
                k => k.name === "left_hip"
            );

        const rightHip =
            keypoints.find(
                k => k.name === "right_hip"
            );

        if (
            !nose ||
            !leftHip ||
            !rightHip
        ) {
            return {
                name: "Unknown",
                confidence: 0
            };
        }

        const hipY =
            (leftHip.y + rightHip.y) / 2;

        let activity = "Standing";
        let confidence = 85;

        if (this.previousNoseY !== null) {

            const movement =
                Math.abs(
                    nose.y -
                    this.previousNoseY
                );

            if (movement > 20) {

                activity = "Running";
                confidence = 95;

            } else if (movement > 10) {

                activity = "Walking";
                confidence = 90;

            }

        }

        const bodyHeight =
            hipY - nose.y;

        if (bodyHeight < 150) {

            activity = "Sitting";
            confidence = 92;

        }

        this.previousNoseY = nose.y;

        return {
            name: activity,
            confidence
        };

    }

    updateUI(activity, face) {

        this.activitiesDetected++;

        document.getElementById(
            "activitiesDetected"
        ).innerText =
            this.activitiesDetected;

        document.getElementById(
            "confidenceScore"
        ).innerText =
            activity.confidence + "%";

        this.resultBox.innerHTML =
            `
            <h2>${activity.name}</h2>
            <p>Activity confidence: ${activity.confidence}%</p>
            <div class="result-divider"></div>
            <p><strong>Face:</strong> ${face?.name || "Unknown"}</p>
            <p>Face confidence: ${face?.confidence ?? 0}%</p>
            `;

        this.addHistory(activity);

    }

    addHistory(activity) {

        const item =
            document.createElement("div");

        item.className =
            "history-item";

        item.innerHTML =
            `
            <strong>
                ${activity.name}
            </strong>

            <div style="margin-top:6px;color:#6b7280;font-size:12px">
                ${new Date().toLocaleString()}
            </div>

            <br>

            Confidence:
            ${activity.confidence}%
            `;

        this.historyBox.prepend(item);

        while (
            this.historyBox.children.length > 10
        ) {

            this.historyBox.removeChild(
                this.historyBox.lastChild
            );

        }

    }

    drawKeypoints(keypoints) {

        keypoints.forEach(point => {

            if (point.score > 0.4) {

                this.ctx.beginPath();

                this.ctx.arc(
                    point.x,
                    point.y,
                    5,
                    0,
                    2 * Math.PI
                );

                this.ctx.fillStyle =
                    "red";

                this.ctx.fill();

            }

        });

    }

    async enrollFaceForSelectedUser() {

        if (!this.isRunning) {
            this.showStatus("Start the camera first to enroll.");
            return;
        }

        const email = this.userSelect.value;
        if (!email) {
            this.showStatus("Select a user to enroll.");
            return;
        }

        if (!this.faceModelsLoaded || typeof faceapi === "undefined") {
            this.showStatus("Face models not loaded (check your internet connection).", "error");
            return;
        }

        try {
            const detection = await faceapi
                .detectSingleFace(this.video, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withFaceDescriptor();

            if (!detection?.descriptor) {
                this.showStatus("No clear face detected. Face the camera and try again.", "error");
                return;
            }

            const faces = this.readFaces();
            const arr = Array.from(detection.descriptor);
            faces[email] = faces[email] || [];
            faces[email].push(arr);
            this.writeFaces(faces);

            this.buildFaceMatcher();

            const user = this.readUsers().find(u => u.email === email);
            this.showStatus(`Face enrolled for ${user?.name || email}.`);
        } catch (err) {
            this.showStatus(`Enroll failed: ${err?.message || err}`, "error");
        }

    }

    clearAllFaces() {
        const ok = confirm("Remove all enrolled faces from this browser?");
        if (!ok) return;
        localStorage.removeItem(this.storageFacesKey);
        this.buildFaceMatcher();
        this.showStatus("All enrolled faces cleared.");
    }

}

window.onload = () => {

    const detector = new ActivityDetector();

    const userSelect = document.getElementById("userSelect");
    if (userSelect) {
        userSelect.addEventListener("change", () => {
            detector.updateEnrollButtonState();
        });
    }

};