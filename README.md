# ultima-componentes

Componentes Web reutilizáveis sobre o [UltimaJS](../ultima), sem build.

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
