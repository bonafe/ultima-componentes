# AGENTS.md

Base: premissas da Rede Papagaio, versão 0.2 (2026-12-05). Fonte única das orientações deste
repositório; o `CLAUDE.md` só importa este arquivo.

## O que é este projeto

Componentes Web reutilizáveis sobre o UltimaJS, para qualquer aplicação. Só dependem do UltimaJS: nada de
Ultima Agora, back end ou domínio (componente do Agora vive no catálogo dele). Requisito principal: funcionar
copiado para outro projeto. Ainda não há spec em `docs/`; o `README.md` descreve cada componente.

## Premissas

- **Sem build:** HTML, CSS e ES modules nativos. Sem framework de terceiros nem npm no navegador. Nunca
  CDN: copie para `vendor/<nome>/` com origem, versão, hash e licença; não edite `vendor/`.
- **Componentes:** Web Components sobre UltimaJS. Entram propriedades, saem `CustomEvent`. Não conhecem
  banco, back end nem uns aos outros. `.js`, `.html` e `.css` separados; caminhos por `import.meta.url`.
- **Container queries:** o componente responde à caixa (`container-type: inline-size` + `@container`),
  não à tela. Toque: alvos de 44 px em `@media (pointer: coarse)`.
- **Acessibilidade (WCAG 2.2 AA):** semântica, teclado, foco visível, rótulos, contraste, nada só por cor,
  alternativa a arrastar, `prefers-reduced-motion`.
- **i18n:** nenhum texto fixo; `i18n/pt-BR.json` (padrão) e `i18n/en.json` por componente; idioma pelo
  `lang` do ancestral; `Intl` para datas, números e plurais; propriedades CSS lógicas.
- **Local-first:** funciona sem rede; o dado só sai por ação explícita; exportar e importar versionados;
  migrações depois da primeira publicação.
- **Back end:** se precisar, é o Inteligência Aberta, **opcional**, atrás de um adaptador. Não crie outro.
- **Celular em um passo:** em desenvolvimento, o servidor escuta na rede local e a própria página mostra um
  QR code com o IP da rede (informado pelo servidor, mesmo se aberta por `localhost`), gerado sem serviço
  externo. Por `http://` no IP não há service worker, câmera, microfone nem localização.
- **Interoperabilidade:** formatos abertos do domínio; formato próprio é documentado e versionado.
- **Domínio:** funções puras, testáveis sem DOM. Núcleo reutilizável não conhece domínio.
- **Público:** nada de hosts, IPs, usuários de máquina, caminhos de home ou segredos no repositório.
- **Honestidade:** documentação não afirma mais do que o código faz.

## Idioma

Componente reutilizável e biblioteca: código em inglês. Domínio da aplicação: português.
Documentação e commits: português. Interface: pelos dicionários.

## Método

- Spec viva em `docs/`, atualizada no mesmo commit; decisões com motivo e alternativas.
- Teste para cada bug; `CHANGELOG.md` para mudança visível.
- Confira a interface no navegador, em celular, temas claro e escuro.
- No resumo, diga o que foi testado, o que não foi e o que falhou.
- Commit e push só quando pedidos. Não amplie o escopo: relate o que notar.

## Estrutura e comandos

```
base/            classe comum (idioma, container) e construtor de DOM
<componente>/    .js, .html, .css, i18n/, demo.html
vendor/          UltimaJS e uqr, copiados
tests/           testes de navegador; tests/run.sh
serve.py         servidor de desenvolvimento na rede local
```

## Particularidades

- Código em inglês (é biblioteca). `vendor/` não se edita.
- Componente não faz leitura de dados do app; local-first aqui significa funcionar sem rede externa.
