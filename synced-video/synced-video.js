// <synced-video>: muted video that follows an outside clock (a song, a timeline). It keeps its place even when no
// clip covers the moment, so the page does not jump. It captures nothing: the app hands it the camera stream.
//   properties: clips [{id, title, start, duration, created, url}], preview (MediaStream or null), texts
//   method: sync(time, playing)
//   events: stop-request (button over the live preview)
//   clips.js has the pure functions.
import { LocalizedComponent } from '../base/component.js';
import { h } from '../base/dom.js';
import { clipsAt, clipToShow, correction } from './clips.js';

export class SyncedVideo extends LocalizedComponent {
    #clips = [];
    #preview = null;
    #time = 0;
    #playing = false;
    #chosen = null;
    #drawnChoices = '';
    #live = null;           // <video> of the camera
    #file = null;           // <video> of the clip
    #failure = null;        // [text key, detail]

    constructor() {
        super({ templateUrl: './synced-video.html', shadowDom: true }, import.meta.url);
        this.upgradeProperties('clips', 'preview', 'texts');
    }

    get clips() { return this.#clips; }
    set clips(value) { this.#clips = value ?? []; this.#drawnChoices = ''; this.update(); }
    get preview() { return this.#preview; }
    set preview(value) { this.#preview = value ?? null; this.update(); }
    get current() { return clipToShow(this.#clips, this.#time, this.#chosen); }

    sync(time, playing) {
        this.#time = time;
        this.#playing = playing;
        this.update();
    }

    onLoad() {
        super.onLoad();
        // iPhone Safari copes badly with one <video> switching between a camera and a file
        const create = () => {
            const video = h('video', { muted: true, playsinline: true, hidden: true });
            video.muted = video.defaultMuted = video.playsInline = true;
            this.$('#stage').prepend(video);
            return video;
        };
        this.#file = create();
        this.#file.preload = 'auto';
        this.#file.addEventListener('error', () => { this.#failure = ['unreadable', this.#file.error?.code ?? '?']; this.update(); });
        this.#file.addEventListener('loadeddata', () => { this.#failure = null; this.update(); });
        this.#live = create();
        this.#live.autoplay = true;
        this.#live.setAttribute('autoplay', '');
        this.$('#stop').addEventListener('click', () => this.send('stop-request'));
    }

    #play(video) {
        return video.play().catch(error => {
            // A play() interrupted by pause() is normal
            if (error.name === 'AbortError') return;
            this.#failure = ['blocked', error.name];
            this.update();
        });
    }

    render() {
        const live = this.#live, file = this.#file;
        if (!file) return;
        const preview = this.#preview;
        this.$('#stop').textContent = this.t('stop');
        this.$('#stop').hidden = !preview;
        this.$('#failure').hidden = !this.#failure;
        this.$('#failure').textContent = this.#failure ? `${this.t(this.#failure[0])} (${this.#failure[1]})` : '';

        const clip = preview ? null : this.current;
        live.hidden = !preview;
        file.hidden = !clip;
        this.$('#empty').hidden = Boolean(preview || clip);
        this.$('#empty').textContent = this.t(this.#clips.length ? 'nothingNow' : 'noClips');
        if (live.srcObject !== preview) {
            live.srcObject = preview;
            if (preview) { this.#failure = null; this.#play(live); }
        }
        if (clip) this.#follow(clip);
        else file.pause();
        this.#paintChoices(clip);
    }

    #follow(clip) {
        const file = this.#file;
        file.setAttribute('aria-label', clip.title);
        if (file.getAttribute('src') !== clip.url) {
            this.#failure = null;
            file.src = clip.url;
            // iPhone leaves the picture black until the video has played once
            this.#play(file).then(() => { if (!this.#playing) file.pause(); });
        }
        const target = this.#time - clip.start;
        const { seek, rate } = correction(target - file.currentTime, this.#playing);
        if (seek && !file.seeking && file.readyState > 0) file.currentTime = target;
        if (file.playbackRate !== rate) file.playbackRate = rate;
        if (this.#playing && file.paused) this.#play(file);
        else if (!this.#playing && !file.paused) file.pause();
    }

    // Only when more than one clip covers the moment
    #paintChoices(clip) {
        const covering = clip ? clipsAt(this.#clips, this.#time) : [];
        const key = `${this.locale} ${clip?.id} ${covering.map(c => c.id).join(' ')}`;
        if (key === this.#drawnChoices) return;
        this.#drawnChoices = key;
        const box = this.$('#choices');
        box.setAttribute('aria-label', this.t('choices'));
        box.replaceChildren(...(covering.length > 1 ? covering : []).map((c, i) => h('button', {
            type: 'button', 'aria-pressed': String(c.id === clip.id), 'aria-label': c.title,
            onClick: () => { this.#chosen = c.id; this.update(); },
        }, h('span', { class: 'number', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'title' }, c.title))));
    }
}

customElements.define('synced-video', SyncedVideo);
