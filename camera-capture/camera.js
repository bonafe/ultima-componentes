// Camera and microphone recording, to be injected by the app and called only by the person's action. Needs a
// secure context (HTTPS or localhost). No interface here.
export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder);

// `choice`: '' (the device decides), 'user' (front), 'environment' (back) or a camera id
export function videoConstraints(choice) {
    const size = { width: { ideal: 1280 }, height: { ideal: 720 } };
    if (!choice) return size;
    if (choice === 'user' || choice === 'environment') return { ...size, facingMode: { ideal: choice } };
    // ideal, not exact: if the chosen camera is gone, record with another instead of failing
    return { ...size, deviceId: { ideal: choice } };
}

// Names only appear after the person has allowed the camera
export async function listCameras() {
    const devices = await navigator.mediaDevices?.enumerateDevices?.() ?? [];
    return devices.filter(d => d.kind === 'videoinput' && d.deviceId && d.label).map(d => ({ id: d.deviceId, name: d.label }));
}

// Returns {stream, start(), stop({keep}) -> Blob or null, release()}. With `keep`, the camera stays on after stop(),
// so that start() records another take without asking again. `voice: false` turns off echo and noise processing, so that
// music in the room is kept in the sound track.
export async function openCamera({ choice = '', voice = true, bitsPerSecond = 2_500_000 } = {}) {
    const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints(choice),
        audio: voice || { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const recorder = new MediaRecorder(stream, { videoBitsPerSecond: bitsPerSecond });
    const chunks = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const release = () => stream.getTracks().forEach(track => track.stop());
    return {
        stream,
        start: () => new Promise(resolve => { chunks.length = 0; recorder.onstart = resolve; recorder.start(); }),
        stop: ({ keep = false } = {}) => new Promise(resolve => {
            const done = blob => { if (!keep) release(); resolve(blob); };
            if (recorder.state === 'inactive') { done(null); return; }
            recorder.onstop = () => done(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'video/mp4' }));
            recorder.stop();
        }),
        release,
    };
}

// Seconds; rejects what has no picture
export function videoDuration(blob) {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const url = URL.createObjectURL(blob);
        let done = false;
        const finish = (action, value) => {
            if (done) return;
            done = true;
            URL.revokeObjectURL(url);
            video.removeAttribute('src');
            action(value);
        };
        const check = () => {
            if (!video.videoWidth) finish(reject, new TypeError('no picture'));
            else if (Number.isFinite(video.duration)) finish(resolve, video.duration);
            // WebM recordings carry no duration: seeking to the end makes the browser compute it
            else video.currentTime = 1e7;
        };
        video.preload = 'metadata';
        video.muted = true;
        video.onloadedmetadata = check;
        video.ondurationchange = () => { if (video.videoWidth && Number.isFinite(video.duration)) finish(resolve, video.duration); };
        video.onerror = () => finish(reject, new TypeError('unreadable video'));
        video.src = url;
    });
}
