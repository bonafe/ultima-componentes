// Which clip to show and how the video catches up with an outside clock (pure functions).
// A clip: {id, title, start, duration, created, url}; `start` is the clock time at second 0 of the video.
export const clipsAt = (clips, time) => clips.filter(c => time >= c.start && time < c.start + c.duration);

// Overlap: the one the person chose, if it covers the time; otherwise the most recently created
export function clipToShow(clips, time, chosen) {
    const covering = clipsAt(clips, time);
    return covering.find(c => c.id === chosen)
        ?? covering.reduce((newest, c) => (!newest || c.created > newest.created ? c : newest), null);
}

// `error` = where the video should be - where it is (s). Playing, small differences are fixed by the rate (the
// video is muted); seeking stutters and is kept for the large ones.
export function correction(error, playing) {
    if (!playing) return { seek: Math.abs(error) > 0.03, rate: 1 };
    if (Math.abs(error) > 0.3) return { seek: true, rate: 1 };
    if (Math.abs(error) < 0.02) return { seek: false, rate: 1 };
    return { seek: false, rate: 1 + Math.max(-0.1, Math.min(0.1, error)) };
}
