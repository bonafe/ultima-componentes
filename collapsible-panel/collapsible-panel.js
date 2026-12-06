// <collapsible-panel>: a section with a bar that never leaves the screen and a body that opens and closes.
//   attributes/properties: heading, collapsed
//   slots: default (body), "actions" (in the bar, in both states), "summary" (in the bar, only when collapsed
//     and the box is wide enough)
//   event: collapse-change {collapsed}, only when the person toggles. The app remembers the choice.
//   The host is a size container named `panel`, so the app's own slotted content may use `@container panel (…)`.
import { ReactiveComponent } from '../vendor/ultima/reactive_component.js';

export class CollapsiblePanel extends ReactiveComponent {
    static get observedAttributes() { return [...super.observedAttributes, 'heading', 'collapsed']; }

    constructor() {
        super({ templateUrl: './collapsible-panel.html', shadowDom: true }, import.meta.url);
    }

    get heading() { return this.getAttribute('heading') ?? ''; }
    set heading(value) { this.setAttribute('heading', value ?? ''); }
    get collapsed() { return this.hasAttribute('collapsed'); }
    set collapsed(value) { this.toggleAttribute('collapsed', Boolean(value)); }

    attributeChangedCallback(name, before, after) {
        super.attributeChangedCallback(name, before, after);
        if (name === 'heading' || name === 'collapsed') this.#paint();
    }

    onLoad() {
        super.onLoad();
        this.rootNode.querySelector('#toggle').addEventListener('click', () => {
            this.collapsed = !this.collapsed;
            this.dispatchEvent(new CustomEvent('collapse-change', { bubbles: true, composed: true, detail: { collapsed: this.collapsed } }));
        });
        this.#paint();
    }

    #paint() {
        const toggle = this.loaded && this.rootNode.querySelector('#toggle');
        if (!toggle) return;
        toggle.setAttribute('aria-expanded', String(!this.collapsed));
        this.rootNode.querySelector('#heading').textContent = this.heading;
        this.rootNode.querySelector('#body').hidden = this.collapsed;
        this.rootNode.querySelector('#summary').hidden = !this.collapsed;
    }
}

customElements.define('collapsible-panel', CollapsiblePanel);
