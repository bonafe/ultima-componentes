# ultima-componentes

Componentes Web reutilizáveis sobre o [UltimaJS](../ultima), sem build.

## Componentes

Cada um tem demonstração, textos em `pt-BR` e `en` quando tem texto próprio (propriedade `texts` para trocar;
idioma pelo `lang` do ancestral) e adapta-se à largura da própria caixa.

| Elemento | Entra | Sai | Função pura |
|---|---|---|---|
| `<spectrum-bars>` | `values` (0..1) | – | `spectrum-bars/spectrum.js`: `spectrumBars` |
| `<markdown-view>` | `source` | – | `markdown-view/markdown.js`: `renderMarkdown` |
| `<data-table>` | `table` | `row-select` | `data-table/csv.js`: `parseCsv` |
| `<node-graph>` | `graph`, atributo `layout` | `node-select` | `node-graph/layout.js`: `layoutGraph` |

| `<collapsible-panel>` | `heading`, `collapsed`, slots `actions` e `summary` | `collapse-change` | – |
| `<synced-video>` | `clips`, `preview`, `sync(time, playing)` | `stop-request` | `synced-video/clips.js` |

`camera-capture/camera.js` grava câmera e microfone (`openCamera`, `listCameras`, `videoDuration`); o app chama por
ação da pessoa e entrega o fluxo ao `<synced-video>`. A demonstração dos dois está em `synced-video/demo.html`.

Módulos para a tela que hospeda janelas (funções, com textos em `i18n/` e CSS a ligar onde forem usados):
`float-window/` (`createFloatFrame`, `openPopout`, `openPip`), `window-bar/` (`buildCompactBar`, `buildSheet`) e
`drop-targets/` (`dropTargetAt`, geometria pura).

Chamada e conversa: `<transcript-view>` e `<chat-view>` (recebem uma `source`, descrita no topo do arquivo);
`video-tile/` (`createTile`, `paintTile`), `audio-level/` (volume e anel de quem fala) e `self-view/` (a própria
câmera e o microfone). Nenhum deles captura câmera ou microfone: o app entrega os fluxos.

Todos precisam de `base/` e `vendor/ultima/`, mantendo a posição relativa.

## `<lan-qr>` e `serve.py`

QR code da própria página, para abrir no celular. Em `localhost`, o componente pergunta o IP da rede ao
`serve.py`. O endereço pode ser editado e copiado.

```bash
./serve.py 8080 --root /caminho/do/projeto     # sem --root, serve a pasta atual
tests/run.sh                                   # Chrome headless
```

Demonstração: `./serve.py` nesta pasta e abra `http://localhost:8080/lan-qr/demo.html`.

```html
<script type="module" src="./lan-qr/lan-qr.js"></script>
<lan-qr></lan-qr>
```

Para usar em outro projeto, copie `lan-qr/`, `vendor/ultima/`, `vendor/uqr/` (mantendo a posição relativa)
e `serve.py`, registrando o commit de origem. Se o projeto já tem o UltimaJS em outro caminho, o `import`
precisa ser ajustado.

Limites: só IPv4 da rota padrão; por `http://` o celular não libera localização, câmera, microfone nem
service worker; o `serve.py` é para desenvolvimento e expõe a pasta servida (menos arquivos ocultos) a
quem estiver na rede. 

## Licença

MIT (`LICENSE`). Terceiros em `vendor/` mantêm as suas: UltimaJS em CC0 1.0, uqr em MIT.
