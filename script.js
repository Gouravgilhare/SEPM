class ActivityDetector {
    constructor() {
        this.video = document.getElementById('video');
        this.canvas = document.getElementById('canvas');
        this.overlay = document.getElementById('overlay');
        this.ctx = this.canvas.getContext('2d');
        this.octx = this.overlay.getContext('2d');

        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.detectionResult = document.getElementById('detectionResult');
        this.confidenceScore = document.getElementById('confidenceScore');
        this.activityHistory = document.getElementById('activityHistory');

        // Settings UI
        this.modelStatus = document.getElementById('modelStatus');
        this.enableMotionEl = document.getElementById('enableMotion');
        this.enablePersonEl = document.getElementById('enablePerson');
        this.enableFaceEl = document.getElementById('enableFace');
        this.showBoxesEl = document.getElementById('showBoxes');
        this.motionThresholdEl = document.getElementById('motionThreshold');
        this.motionThresholdValueEl = document.getElementById('motionThresholdValue');

        // Signals UI
        this.motionLevelEl = document.getElementById('motionLevel');
        this.motionStatusEl = document.getElementById('motionStatus');
        this.personCountEl = document.getElementById('personCount');
        this.faceCountEl = document.getElementById('faceCount');

        // Runtime state
        this.isDetecting = false;
        this.stream = null;
        this.animationId = null;
        this.framesProcessed = 0;
        this.activitiesDetected = 0;
        this.fpsFrames = 0;
        this.fpsWindowStart = 0;

        // Motion detection buffers
        this.motionThreshold = Number(this.motionThresholdEl?.value ?? 12);
        this.prevSmallFrame = null;
        this.smallCanvas = document.createElement('canvas');
        this.smallCanvas.width = 96;
        this.smallCanvas.height = 72;
        this.smallCtx = this.smallCanvas.getContext('2d', { willReadFrequently: true });

        // ML models
        this.cocoModel = null;
        this.faceModel = null;
        this.inferenceInFlight = { person: false, face: false };
        this.lastPersonInferenceAt = 0;
        this.lastFaceInferenceAt = 0;
        this.latestPersons = [];
        this.latestFaces = [];

        this.init();
    }

    init() {
        this.startBtn?.addEventListener('click', () => this.startDetection());
        this.stopBtn?.addEventListener('click', () => this.stopDetection());

        this.motionThresholdEl?.addEventListener('input', () => {
            this.motionThreshold = Number(this.motionThresholdEl.value);
            if (this.motionThresholdValueEl) this.motionThresholdValueEl.textContent = String(this.motionThreshold);
        });
        if (this.motionThresholdValueEl) this.motionThresholdValueEl.textContent = String(this.motionThreshold);

        const maybeLoadModels = () => {
            if (this.isDetecting) this.ensureModelsLoaded();
        };
        this.enablePersonEl?.addEventListener('change', maybeLoadModels);
        this.enableFaceEl?.addEventListener('change', maybeLoadModels);

        this.setModelStatus('Idle', false);
    }

    async startDetection() {
        if (this.isDetecting) return;

        // getUserMedia does NOT work on file:// — requires secure context (https or localhost)
        if (!window.isSecureContext) {
            this.showError('Camera requires HTTPS or localhost. Open via VS Code Live Server or run a local server (localhost).');
            return;
        }
        if (!navigator.mediaDevices?.getUserMedia) {
            this.showError('Camera API not supported in this browser. Try Chrome/Edge on desktop.');
            return;
        }

        this.framesProcessed = 0;
        this.activitiesDetected = 0;
        this.fpsFrames = 0;
        this.fpsWindowStart = performance.now();
        this.prevSmallFrame = null;
        this.latestPersons = [];
        this.latestFaces = [];
        this.activityHistory.innerHTML = '';

        this.startBtn.disabled = true;
        this.stopBtn.disabled = false;
        this.isDetecting = true;

        this.updateUI('waiting', `
            <div class="activity-card waiting">
                <i class="fas fa-circle-notch fa-spin"></i>
                <h4>Starting…</h4>
                <p>Requesting camera permission</p>
            </div>
        `);

        try {
            await this.ensureCameraStarted();
        } catch (e) {
            this.isDetecting = false;
            this.startBtn.disabled = false;
            this.stopBtn.disabled = true;
            this.handleCameraError(e);
            return;
        }

        // Motion works without models, so we load ML in background
        this.ensureModelsLoaded();

        this.updateUI('waiting', `
            <div class="activity-card waiting">
                <i class="fas fa-bolt"></i>
                <h4>Detecting…</h4>
                <p>Motion + AI signals are running</p>
            </div>
        `);

        this.detectLoop();
    }

    stopDetection() {
        this.isDetecting = false;
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        this.stopCamera();
        this.clearOverlay();

        this.confidenceScore.textContent = '0%';
        this.motionLevelEl.textContent = '0';
        this.motionStatusEl.textContent = 'Stopped';
        this.personCountEl.textContent = '0';
        this.faceCountEl.textContent = '0';
        document.getElementById('detectionSpeed').textContent = '0';

        this.setModelStatus('Idle', false);
        this.updateUI('waiting', `
            <div class="activity-card waiting">
                <i class="fas fa-stop"></i>
                <h4>Stopped</h4>
                <p>Click Start to begin again</p>
            </div>
        `);
    }

    async ensureCameraStarted() {
        if (this.stream) return;

        this.stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 },
            audio: false
        });

        this.video.srcObject = this.stream;
        await new Promise((resolve) => {
            this.video.onloadedmetadata = () => resolve();
        });

        await this.video.play().catch(() => {
            // Some browsers require user gesture; we are in click handler so ok.
        });

        this.canvas.width = this.video.videoWidth || 640;
        this.canvas.height = this.video.videoHeight || 480;
        this.overlay.width = this.canvas.width;
        this.overlay.height = this.canvas.height;
    }

    stopCamera() {
        if (!this.stream) return;
        for (const track of this.stream.getTracks()) track.stop();
        this.stream = null;
        this.video.srcObject = null;
    }

    handleCameraError(error) {
        console.error('Camera error:', error);
        const name = error?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            this.showError('Camera permission denied. Allow camera access in the browser site settings and try again.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            this.showError('No camera device found. Plug in a webcam or check your device camera.');
        } else if (name === 'NotReadableError') {
            this.showError('Camera is already in use by another app (Zoom/Meet/etc). Close it and try again.');
        } else if (name === 'SecurityError') {
            this.showError('Camera blocked by browser security. Use HTTPS or localhost.');
        } else {
            this.showError('Camera could not be started. Use HTTPS/localhost and try again.');
        }
    }

    async detectLoop() {
        if (!this.isDetecting) return;

        const now = performance.now();
        this.framesProcessed++;
        this.fpsFrames++;

        const fpsWindowMs = now - this.fpsWindowStart;
        if (fpsWindowMs >= 1000) {
            const fps = Math.round((this.fpsFrames * 1000) / fpsWindowMs);
            document.getElementById('detectionSpeed').textContent = String(fps);
            this.fpsFrames = 0;
            this.fpsWindowStart = now;
        }

        document.getElementById('framesProcessed').textContent = String(this.framesProcessed);

        // Draw current frame
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

        // Motion
        if (this.enableMotionEl?.checked) {
            const motionPercent = this.computeMotionPercent();
            this.motionLevelEl.textContent = String(motionPercent);
            this.motionStatusEl.textContent = motionPercent >= this.motionThreshold ? 'Motion detected' : 'No motion';
        } else {
            this.motionLevelEl.textContent = '0';
            this.motionStatusEl.textContent = 'Disabled';
        }

        // ML models (throttled)
        this.runInferenceIfDue(now);

        // Overlay boxes
        if (this.showBoxesEl?.checked) this.drawOverlay();
        else this.clearOverlay();

        // Demo activity recognition
        const activity = this.recognizeActivity();
        this.activitiesDetected++;
        document.getElementById('activitiesDetected').textContent = String(this.activitiesDetected);
        this.updateDetectionResult(activity);
        this.addToHistory(activity);

        this.animationId = requestAnimationFrame(() => this.detectLoop());
    }

    computeMotionPercent() {
        this.smallCtx.drawImage(this.video, 0, 0, this.smallCanvas.width, this.smallCanvas.height);
        const frame = this.smallCtx.getImageData(0, 0, this.smallCanvas.width, this.smallCanvas.height);

        if (!this.prevSmallFrame) {
            this.prevSmallFrame = frame;
            return 0;
        }

        const curr = frame.data;
        const prev = this.prevSmallFrame.data;

        let diffSum = 0;
        const step = 8; // sample every 2 pixels
        for (let i = 0; i < curr.length; i += step) {
            const dr = Math.abs(curr[i] - prev[i]);
            const dg = Math.abs(curr[i + 1] - prev[i + 1]);
            const db = Math.abs(curr[i + 2] - prev[i + 2]);
            diffSum += (dr + dg + db) / 3;
        }

        this.prevSmallFrame = frame;

        const samples = curr.length / step;
        const avgDiff = diffSum / samples; // 0..255
        const percent = Math.max(0, Math.min(100, Math.round((avgDiff / 255) * 100)));
        return percent;
    }

    async ensureModelsLoaded() {
        const needsPerson = !!this.enablePersonEl?.checked;
        const needsFace = !!this.enableFaceEl?.checked;

        if (!needsPerson && !needsFace) {
            this.setModelStatus('Ready (motion only)', false);
            return;
        }

        this.setModelStatus('Loading models', true);
        try {
            const loaders = [];
            if (needsPerson && !this.cocoModel && window.cocoSsd?.load) {
                loaders.push(window.cocoSsd.load().then((m) => { this.cocoModel = m; }));
            }
            if (needsFace && !this.faceModel && window.blazeface?.load) {
                loaders.push(window.blazeface.load().then((m) => { this.faceModel = m; }));
            }
            await Promise.all(loaders);
            this.setModelStatus('Ready', false);
        } catch (e) {
            console.warn('Model loading failed:', e);
            this.setModelStatus('Model load failed', false);
        }
    }

    runInferenceIfDue(now) {
        if (this.enablePersonEl?.checked && this.cocoModel && !this.inferenceInFlight.person && (now - this.lastPersonInferenceAt) > 250) {
            this.inferenceInFlight.person = true;
            this.lastPersonInferenceAt = now;
            this.cocoModel.detect(this.video).then((preds) => {
                if (!this.isDetecting) return;
                const persons = (preds || []).filter(p => p.class === 'person' && (p.score ?? 0) >= 0.5);
                this.latestPersons = persons;
                this.personCountEl.textContent = String(persons.length);
            }).catch((e) => {
                console.warn('Person inference failed:', e);
            }).finally(() => {
                this.inferenceInFlight.person = false;
            });
        }

        if (this.enableFaceEl?.checked && this.faceModel && !this.inferenceInFlight.face && (now - this.lastFaceInferenceAt) > 500) {
            this.inferenceInFlight.face = true;
            this.lastFaceInferenceAt = now;
            this.faceModel.estimateFaces(this.video, false).then((faces) => {
                if (!this.isDetecting) return;
                this.latestFaces = faces || [];
                this.faceCountEl.textContent = String(this.latestFaces.length);
            }).catch((e) => {
                console.warn('Face inference failed:', e);
            }).finally(() => {
                this.inferenceInFlight.face = false;
            });
        }

        if (!this.enablePersonEl?.checked) {
            this.latestPersons = [];
            this.personCountEl.textContent = '0';
        }
        if (!this.enableFaceEl?.checked) {
            this.latestFaces = [];
            this.faceCountEl.textContent = '0';
        }
    }

    clearOverlay() {
        this.octx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    }

    drawOverlay() {
        this.clearOverlay();

        // Persons (green)
        this.octx.lineWidth = 2;
        this.octx.strokeStyle = '#00aa00';
        this.octx.fillStyle = 'rgba(0, 170, 0, 0.15)';
        this.octx.font = '14px Verdana';
        this.octx.textBaseline = 'top';

        for (const p of this.latestPersons) {
            const [x, y, w, h] = p.bbox;
            this.octx.fillRect(x, y, w, h);
            this.octx.strokeRect(x, y, w, h);
            const label = `person ${Math.round((p.score ?? 0) * 100)}%`;
            const labelW = this.octx.measureText(label).width + 8;
            this.octx.fillStyle = 'rgba(0, 170, 0, 0.85)';
            this.octx.fillRect(x, Math.max(0, y - 18), labelW, 16);
            this.octx.fillStyle = '#fff';
            this.octx.fillText(label, x + 4, Math.max(0, y - 16));
            this.octx.fillStyle = 'rgba(0, 170, 0, 0.15)';
        }

        // Faces (blue)
        this.octx.strokeStyle = '#003399';
        this.octx.fillStyle = 'rgba(0, 51, 153, 0.12)';
        for (const f of this.latestFaces) {
            const x = f?.topLeft?.[0] ?? 0;
            const y = f?.topLeft?.[1] ?? 0;
            const w = (f?.bottomRight?.[0] ?? 0) - x;
            const h = (f?.bottomRight?.[1] ?? 0) - y;
            this.octx.fillRect(x, y, w, h);
            this.octx.strokeRect(x, y, w, h);
        }
    }

    recognizeActivity() {
        const activities = [
            { name: 'Walking', icon: 'fa-walking', confidence: 0.85 },
            { name: 'Running', icon: 'fa-running', confidence: 0.92 },
            { name: 'Sitting', icon: 'fa-chair', confidence: 0.78 },
            { name: 'Standing', icon: 'fa-male', confidence: 0.88 },
            { name: 'Jumping', icon: 'fa-space-shuttle', confidence: 0.91 },
            { name: 'Stretching', icon: 'fa-expand-arrows-alt', confidence: 0.82 }
        ];
        const randomActivity = activities[Math.floor(Math.random() * activities.length)];
        randomActivity.confidence = Math.max(0.7, randomActivity.confidence + (Math.random() - 0.5) * 0.1);
        return randomActivity;
    }

    updateDetectionResult(activity) {
        this.confidenceScore.textContent = Math.round(activity.confidence * 100) + '%';
        this.updateUI('detected', `
            <div class="activity-card detected">
                <i class="fas ${activity.icon}"></i>
                <h4>${activity.name}</h4>
                <p>Confidence: ${Math.round(activity.confidence * 100)}%</p>
            </div>
        `);
    }

    updateUI(state, content) {
        this.detectionResult.className = `detection-result ${state}`;
        this.detectionResult.innerHTML = content;
    }

    addToHistory(activity) {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.innerHTML = `
            <span><i class="fas ${activity.icon}"></i> ${activity.name}</span>
            <small>${Math.round(activity.confidence * 100)}%</small>
        `;
        this.activityHistory.insertBefore(historyItem, this.activityHistory.firstChild);
        while (this.activityHistory.children.length > 5) {
            this.activityHistory.removeChild(this.activityHistory.lastChild);
        }
    }

    showError(message) {
        this.updateUI('error', `
            <div class="activity-card">
                <i class="fas fa-triangle-exclamation" style="color: #b00000;"></i>
                <h4>Error</h4>
                <p>${message}</p>
            </div>
        `);
        this.detectionResult.className += ' error';
    }

    setModelStatus(text, spinning) {
        if (!this.modelStatus) return;
        const lower = String(text).toLowerCase();
        const icon = spinning
            ? '<i class="fas fa-circle-notch fa-spin"></i>'
            : lower.includes('idle')
                ? '<i class="fas fa-pause-circle"></i>'
                : lower.includes('fail')
                    ? '<i class="fas fa-triangle-exclamation"></i>'
                    : '<i class="fas fa-check-circle"></i>';
        this.modelStatus.innerHTML = `${icon} <span>${text}</span>`;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new ActivityDetector();
});