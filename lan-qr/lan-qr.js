// <lan-qr>: shows a QR code of the current page so a phone can open it.
// On localhost it asks the development server (serve.py) for the LAN address.
// The address can be edited and copied (ideas from the invite dialog of ultima-agora).
//   attributes: url (address to show instead of the page's), open (starts expanded), lang
//   properties: texts (overrides), pageUrl and fetchLanOrigin (injection, used by tests)
//   event: lan-qr-ready {url}, after loading and after each edit (null: no reachable address)
import { ReactiveComponent } from '../vendor/ultima/reactive_component.js';
import { renderSVG } from '../vendor/uqr/uqr.js';

const LOCAL_HOSTS = /^(localhost|.*\.localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1?\])$/;
const DEFAULT_LOCALE = 'pt-BR';
const dictionaries = new Map();

function loadDictionary(locale) {
    if (!dictionaries.has(locale)) {
        dictionaries.set(locale, fetch(new URL(`./i18n/${locale}.json`, import.meta.url)).then(r => r.json()));
    }
    return dictionaries.get(locale);
}

// lang of the nearest ancestor, crossing shadow roots.
export function localeFor(element) {
    let node = element;
    while (node) {
        const found = node.closest('[lang]');
        if (found) return /^en\b/i.test(found.lang) ? 'en' : DEFAULT_LOCALE;
        node = node.getRootNode().host;
    }
    return DEFAULT_LOCALE;
}

async function defaultFetchLanOrigin() {
    const response = await fetch('/__lan.json', { cache: 'no-store' });
    return response.ok ? (await response.json()).origin : null;
}

// Why another device could not open this address: a dictionary key, or null.
export function linkProblem(link) {
    let url;
    try { url = new URL(link); } catch { return 'invalid'; }
    if (!/^https?:$/.test(url.protocol)) return url.protocol === 'file:' ? 'unreachable' : 'invalid';
    return LOCAL_HOSTS.test(url.hostname) ? 'unreachable' : null;
}

export async function reachableUrl(pageUrl, fetchLanOrigin) {
    const url = new URL(pageUrl);
    if (url.protocol !== 'file:' && !LOCAL_HOSTS.test(url.hostname)) return url.href;
    if (url.protocol === 'file:') return null;
    try {
        const origin = await fetchLanOrigin();
        return origin ? new URL(url.pathname + url.search + url.hash, origin).href : null;
    } catch {
        return null; // static hosting has no /__lan.json
    }
}

export class LanQr extends ReactiveComponent {
    static get observedAttributes() { return [...super.observedAttributes, 'url', 'lang', 'open']; }

    #texts = {};
    #strings = null;
    #source = null;
    #run = 0;
    #langObserver = new MutationObserver(() => this.refresh());

    pageUrl = null;
    fetchLanOrigin = defaultFetchLanOrigin;

    constructor() {
        super({ templateUrl: './lan-qr.html', shadowDom: true }, import.meta.url);
    }

    get texts() { return this.#texts; }
    set texts(value) { this.#texts = value ?? {}; this.refresh(); }

    connectedCallback() {
        this.#langObserver.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['lang'] });
        this.refresh();
    }

    disconnectedCallback() { this.#langObserver.disconnect(); }

    attributeChangedCallback(name, oldValue, newValue) {
        super.attributeChangedCallback(name, oldValue, newValue);
        if (name !== 'data-state' && this.isConnected) this.refresh();
    }

    onLoad() {
        super.onLoad();
        this.refs.link.addEventListener('input', () => this.#paint());
        this.refs.copy.addEventListener('click', () => this.#copy());
    }

    async refresh() {
        const run = ++this.#run;
        await this.whenLoaded();
        const page = this.getAttribute('url') ?? this.pageUrl ?? location.href;
        const [dictionary, url] = await Promise.all([
            loadDictionary(localeFor(this)),
            reachableUrl(page, this.fetchLanOrigin),
        ]);
        if (run !== this.#run) return; // a newer refresh won

        this.#strings = { ...dictionary, ...this.#texts };
        this.state = { t: this.#strings };
        if (this.hasAttribute('open')) this.refs.details.open = true;
        // Keep what the person typed when only the language changed.
        const source = url ?? page;
        if (source !== this.#source) {
            this.#source = source;
            this.refs.link.value = source;
        }
        this.#paint();
    }

    #paint() {
        const t = this.#strings;
        if (!t) return;
        const { code, message, link, warning, copied } = this.refs;
        const url = link.value.trim();
        let problem = linkProblem(url);
        let svg = '';
        if (!problem) {
            try { svg = renderSVG(url, { ecc: 'M', border: 4 }); } catch { problem = 'tooLong'; }
        }
        code.innerHTML = svg;
        code.hidden = !svg;
        code.setAttribute('aria-label', t.codeLabel);
        message.textContent = problem ? t[problem] : t.scan;
        warning.textContent = t.insecure;
        warning.hidden = !svg || !url.startsWith('http:');
        copied.textContent = '';
        this.dispatchEvent(new CustomEvent('lan-qr-ready', { bubbles: true, composed: true, detail: { url: svg ? url : null } }));
    }

    async #copy() {
        const { link, copied } = this.refs;
        try {
            await navigator.clipboard.writeText(link.value.trim());
            copied.textContent = this.#strings.copied;
        } catch { // no clipboard outside secure contexts
            link.select();
            copied.textContent = this.#strings.selected;
        }
    }
}

customElements.define('lan-qr', LanQr);
