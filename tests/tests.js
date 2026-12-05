import { reachableUrl } from '../lan-qr/lan-qr.js';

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
