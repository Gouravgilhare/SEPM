class ActivityDetector {
    constructor() {
        this.video = document.getElementById('video');
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.detectionResult = document.getElementById('detectionResult');
        this.confidenceScore = document.getElementById('confidenceScore');
        this.activityHistory = document.getElementById('activityHistory');
        
        this.isDetecting = false;
        this.framesProcessed = 0;
        this.activitiesDetected = 0;
        this.lastTimestamp = 0;
        this.activityHistoryList = [];
        this.currentActivity = null;
        this.animationId = null;
        
        this.init();
    }

    async init() {
        try {
            // Request camera access
            await this.setupCamera();
            
            // Setup event listeners
            this.startBtn.addEventListener('click', () => this.startDetection());
            this.stopBtn.addEventListener('click', () => this.stopDetection());
            
            console.log('ActivityDetector initialized successfully!');
        } catch (error) {
            console.error('Initialization failed:', error);
            this.showError('Camera access denied or not available');
        }
    }

    async setupCamera() {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 }
        });
        this.video.srcObject = stream;
        await new Promise(resolve => {
            this.video.onloadedmetadata = () => {
                this.canvas.width = this.video.videoWidth;
                this.canvas.height = this.video.videoHeight;
                resolve();
            };
        });
    }

    

  startDetection() {
    if (this.isDetecting) return;

    this.framesProcessed = 0;
    this.activitiesDetected = 0;
    this.activityHistory.innerHTML = '';
    this.isDetecting = true;
    this.lastTimestamp = performance.now();
    this.startBtn.disabled = true;
    this.stopBtn.disabled = false;

    this.updateUI('waiting', 'Detecting activities... <i class="fas fa-spinner fa-spin"></i>');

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

    this.updateUI('waiting', 'Detection stopped. Click Start to continue.');
    this.confidenceScore.textContent = '0%';
}
   

    async detectLoop() {
        if (!this.isDetecting) return;

        const timestamp = performance.now();
        const deltaTime = timestamp - this.lastTimestamp;
        this.framesProcessed++;

        // Update FPS every second
        if (deltaTime > 1000) {
            const fps = Math.round(1000 / deltaTime);
            document.getElementById('detectionSpeed').textContent = fps;
            this.lastTimestamp = timestamp;
        }

        // Draw video frame to canvas
        this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

        // Simulate pose detection and activity recognition
        const activity = this.recognizeActivity();
        
        if (true) {
        this.currentActivity = activity;
        this.activitiesDetected++;
        this.updateDetectionResult(activity);
        this.addToHistory(activity);
        document.getElementById('activitiesDetected').textContent = this.activitiesDetected;
}
        // Update stats
        document.getElementById('framesProcessed').textContent = this.framesProcessed;

        this.animationId = requestAnimationFrame(() => this.detectLoop());
    }

    recognizeActivity() {
        // Simulated activity recognition based on random patterns
        // In real implementation, use pose landmarks from ML model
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
            <i class="fas ${activity.icon}"></i>
            <h4>${activity.name}</h4>
            <p>Confidence: ${Math.round(activity.confidence * 100)}%</p>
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
            <small>${Math.round(activity.confidence * 100)}% confidence</small>
        `;
        
        this.activityHistory.insertBefore(historyItem, this.activityHistory.firstChild);
        
        // Keep only last 5 activities
        while (this.activityHistory.children.length > 5) {
            this.activityHistory.removeChild(this.activityHistory.lastChild);
        }
    }

    showError(message) {
        this.updateUI('error', `
            <i class="fas fa-exclamation-triangle" style="color: #dc3545;"></i>
            <h4>Error</h4>
            <p>${message}</p>
        `);
        this.detectionResult.className += ' error';
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    new ActivityDetector();
});