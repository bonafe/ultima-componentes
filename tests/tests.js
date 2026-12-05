import { reachableUrl } from '../lan-qr/lan-qr.js';
import '../spectrum-bars/spectrum-bars.js';
import '../markdown-view/markdown-view.js';
import '../data-table/data-table.js';
import '../node-graph/node-graph.js';
import { spectrumBars } from '../spectrum-bars/spectrum.js';
import { renderMarkdown } from '../markdown-view/markdown.js';
import { parseCsv } from '../data-table/csv.js';
import { layoutGraph } from '../node-graph/layout.js';
import { createFloatFrame } from '../float-window/float-frame.js';
import { buildCompactBar } from '../window-bar/window-bar.js';
import { zoneOf } from '../drop-targets/drop-targets.js';
import '../transcript-view/transcript-view.js';
import '../chat-view/chat-view.js';
import { createTile, paintTile } from '../video-tile/video-tile.js';
import { levelOf } from '../audio-level/audio-levels.js';
import { createSelfView } from '../self-view/self-view.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const equal = (a, b) => { if (a !== b) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const lan = async () => 'http://192.168.0.10:8080';

async function mount(setup, parent = document.getElementById('stage')) {
    const element = document.createElement('lan-qr');
    setup(element);
    const ready = new Promise(resolve => element.addEventListener('lan-qr-ready', resolve, { once: true }));
    parent.append(element);
    await ready;
    return element;
}
const next = element => new Promise(resolve => element.addEventListener('lan-qr-ready', resolve, { once: true }));
const $ = (element, selector) => element.shadowRoot.querySelector(selector);

test('localhost becomes the LAN address, keeping path and hash', async () => {
    equal(await reachableUrl('http://localhost:8080/app/?a=1#/x', lan), 'http://192.168.0.10:8080/app/?a=1#/x');
});
test('a public address is kept and the server is not asked', async () => {
    equal(await reachableUrl('https://example.org/a', () => { throw new Error('asked'); }), 'https://example.org/a');
});
test('localhost without a server answer has no address', async () => {
    equal(await reachableUrl('http://127.0.0.1/', async () => { throw new Error('404'); }), null);
});
test('shows code, link and the HTTP warning', async () => {
    const e = await mount(e => { e.pageUrl = 'http://localhost:8080/'; e.fetchLanOrigin = lan; });
    equal($(e, '.code svg') !== null, true);
    equal($(e, 'input').value, 'http://192.168.0.10:8080/');
    equal($(e, '.warning').hidden, false);
});
test('no warning on HTTPS', async () => {
    const e = await mount(e => e.setAttribute('url', 'https://example.org/'));
    equal($(e, '.warning').hidden, true);
});
test('unreachable address shows no code', async () => {
    const e = await mount(e => { e.pageUrl = 'http://localhost/'; e.fetchLanOrigin = async () => null; });
    equal($(e, '.code').hidden, true);
});
test('editing the address updates the code', async () => {
    const e = await mount(e => { e.pageUrl = 'http://localhost/'; e.fetchLanOrigin = async () => null; });
    const type = value => {
        const changed = next(e);
        $(e, 'input').value = value;
        $(e, 'input').dispatchEvent(new Event('input'));
        return changed;
    };
    equal((await type('http://192.168.0.20/')).detail.url, 'http://192.168.0.20/');
    equal($(e, '.code').hidden, false);
    equal((await type('nonsense')).detail.url, null);
    equal($(e, '.code').hidden, true);
});
test('copy button gives feedback', async () => {
    const e = await mount(e => e.setAttribute('url', 'https://example.org/'));
    $(e, 'button').click();
    await new Promise(r => setTimeout(r, 200));
    equal($(e, '[role=status]').textContent !== '', true);
});
test('follows the ancestor lang and reacts to changes', async () => {
    const box = document.createElement('div');
    box.lang = 'en';
    document.getElementById('stage').append(box);
    const e = await mount(e => e.setAttribute('url', 'https://example.org/'), box);
    equal($(e, 'summary').textContent, 'Open on your phone');
    const changed = next(e);
    box.lang = 'pt-BR';
    await changed;
    equal($(e, 'summary').textContent, 'Abrir no celular');
});
test('both dictionaries have the same keys', async () => {
    const [a, b] = await Promise.all(['pt-BR', 'en'].map(l => fetch(`../lan-qr/i18n/${l}.json`).then(r => r.json())));
    equal(Object.keys(a).sort().join(), Object.keys(b).sort().join());
});
test('server publishes the LAN origin and hides dot files', async () => {
    const body = await (await fetch('/__lan.json')).json();
    equal('origin' in body, true);
    equal((await fetch('/.gitignore')).status, 404); // exists in the repository
    equal((await fetch('/%2egitignore')).status, 404);
});

// ---- shared components ----
export const COMPONENTS = ['spectrum-bars', 'markdown-view', 'data-table', 'node-graph'];

async function make(tag, setup = () => {}, parent = document.getElementById('stage')) {
    const element = document.createElement(tag);
    setup(element);
    parent.append(element);
    await element.whenReady();
    return element;
}
const until = async fn => { for (let i = 0; i < 200; i++) { if (fn()) return; await new Promise(r => setTimeout(r, 10)); } throw new Error('condition not met'); };
const heard = (element, name) => new Promise(resolve => element.addEventListener(name, e => resolve(e.detail), { once: true }));

test('every component has the same keys in both dictionaries', async () => {
    for (const name of COMPONENTS) {
        const [a, b] = await Promise.all(['pt-BR', 'en'].map(l => fetch(`../${name}/i18n/${l}.json`).then(r => r.json())));
        equal(`${name}:${Object.keys(a).sort()}`, `${name}:${Object.keys(b).sort()}`);
    }
});
test('every component declares itself a size container and fits a 320px box', async () => {
    const box = document.createElement('div');
    box.style.width = '320px';
    document.getElementById('stage').append(box);
    for (const name of COMPONENTS) {
        const element = await make(name, () => {}, box);
        equal(`${name}:${getComputedStyle(element).containerType}`, `${name}:inline-size`);
        equal(`${name}:${element.getBoundingClientRect().width <= 320}`, `${name}:true`);
    }
    box.remove();
});
test('a language change and a text override are followed', async () => {
    const box = document.createElement('div');
    box.lang = 'en';
    document.getElementById('stage').append(box);
    const e = await make('data-table', () => {}, box);
    const empty = () => e.shadowRoot.querySelector('#empty').textContent;
    equal(empty(), 'No data.');
    box.lang = 'pt-BR';
    await until(() => empty() === 'Sem dados.');
    e.texts = { empty: 'nada aqui' };
    equal(empty(), 'nada aqui');
    box.remove();
});
test('spectrum: higher sounds fill higher bars, silence none; the element draws one bar per value', async () => {
    const tone = hz => Float32Array.from({ length: 512 }, (_, i) => Math.sin(2 * Math.PI * hz * i / 48000));
    const loudest = v => v.indexOf(Math.max(...v));
    equal(loudest(spectrumBars(tone(200), 48000)) < loudest(spectrumBars(tone(3000), 48000)), true);
    equal(spectrumBars(new Float32Array(512), 48000).every(v => v === 0), true);
    const e = await make('spectrum-bars');
    e.values = [0, 1, 0.5];
    equal([...e.shadowRoot.querySelectorAll('i')].map(i => i.style.height).join(), '8%,100%,54%');
});
test('markdown never turns input into markup', async () => {
    equal(renderMarkdown('<img src=x onerror=alert(1)>').includes('<img'), false);
    equal(renderMarkdown('[x](javascript:alert(1))').includes('href'), false);
    const e = await make('markdown-view', e => { e.source = '# Oi'; });
    equal(e.shadowRoot.querySelector('h1').textContent, 'Oi');
});
test('table: CSV, selection by keyboard and sorting by number', async () => {
    const e = await make('data-table', e => { e.table = parseCsv('nome,n\n"a, b",10\nc,2'); });
    const first = () => e.shadowRoot.querySelector('tbody tr td').textContent;
    equal(first(), 'a, b');
    e.shadowRoot.querySelector('th[data-key="n"]').click();
    equal(first(), 'c');
    const chosen = heard(e, 'row-select');
    e.shadowRoot.querySelector('tbody tr').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    equal((await chosen).row.nome, 'c');
});
test('graph: deterministic layout and node selection', async () => {
    const graph = { nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c', label: 'C' }], edges: [{ from: 'a', to: 'b' }] };
    equal(JSON.stringify([...layoutGraph(graph, 'force')]), JSON.stringify([...layoutGraph(graph, 'force')]));
    const e = await make('node-graph', e => { e.graph = graph; });
    const chosen = heard(e, 'node-select');
    e.shadowRoot.querySelector('.node[data-id="c"]').dispatchEvent(new MouseEvent('click'));
    equal((await chosen).label, 'C');
    equal(e.selected, 'c');
});

test('windows: float frame and compact bar speak the language of their place, and drop targets are geometry', async () => {
    const box = document.createElement('div');
    box.lang = 'en';
    box.style.cssText = 'position:relative;width:600px;height:400px';
    document.getElementById('stage').append(box);
    const frame = createFloatFrame({ layer: box, title: 'T', rect: { x: 10, y: 10, w: 300, h: 200 }, onDock() {}, onPopout() {} });
    equal(box.querySelector('.float-btn').getAttribute('aria-label'), 'Open in another browser window');
    frame.destroy();
    const bar = buildCompactBar({ records: [{ id: 'a', label: 'A' }], active: 'a', activity: new Set(), onSelect() {}, onMore() {}, texts: { windows: 'W' } });
    equal(bar.getAttribute('aria-label'), 'W');
    equal(zoneOf({ left: 0, top: 0, width: 100, height: 100 }, 10, 50), 'left');
    box.remove();
});

test('call pieces: a tile asks to open its person, silence has level zero, the self view hides when nothing is on', async () => {
    const person = { self: false, mic: true, cam: false, stream: null, clientId: 3, user: { id: 'a', name: 'Ana' } };
    const tile = createTile(person);
    paintTile(tile, person);
    let asked = null;
    tile.element.addEventListener('open-person', e => { asked = e.detail; });
    tile.open.click();
    equal(asked.userId, 'a');
    equal(tile.open.getAttribute('aria-label'), 'Abrir Ana em uma janela');
    equal(levelOf(new Float32Array(64)), 0);
    const view = createSelfView({ joined: false, participants: [] });
    view.paint();
    equal(view.element.hidden, true);
});
test('transcript and chat views: same keys in both languages, content never becomes markup', async () => {
    for (const name of ['transcript-view', 'chat-view', 'video-tile', 'float-window', 'window-bar']) {
        const [a, b] = await Promise.all(['pt-BR', 'en'].map(l => fetch(`../${name}/i18n/${l}.json`).then(r => r.json())));
        equal(`${name}:${Object.keys(a).sort()}`, `${name}:${Object.keys(b).sort()}`);
    }
    const author = { id: 'a', name: 'Ana' }, createdAt = new Date().toISOString();
    const common = { me: { id: 'me', name: 'Eu' }, hasMore: false, available: () => true, onChange: () => () => {} };
    const said = await make('transcript-view', e => { e.source = { ...common, pending: 0, segments: [{ id: '1', author, body: '<img src=x>', createdAt }] }; });
    equal(said.shadowRoot.querySelector('.segment p').textContent, '<img src=x>');
    equal(said.shadowRoot.querySelector('img'), null);
    const chat = await make('chat-view', e => { e.source = { ...common, canWrite: false, lastRead: null, ready: Promise.resolve(), mentionsMe: () => false, markRead() {}, messages: [{ id: '1', seq: 1, author, body: '**oi**', createdAt }] }; });
    equal(chat.shadowRoot.querySelector('.body strong').textContent, 'oi');
    equal(chat.shadowRoot.querySelector('#composer').hidden, true);
});

const lines = [];
let passed = 0;
for (const { name, fn } of tests) {
    try {
        await Promise.race([fn(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000))]);
        passed++; lines.push(`ok ${name}`);
    } catch (error) { lines.push(`FAIL ${name}: ${error.message}`); }
}
document.getElementById('results').textContent = lines.join('\n');
document.getElementById('summary').textContent = `${passed}/${tests.length} passed`;
