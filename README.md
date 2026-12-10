# Monzo

Monzo bank: balance of the account and savings pots

_Intégration Monzo pour Gladys Assistant : soldes des comptes et des cagnottes (Royaume-Uni, cloud)._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: first version. See the user documentation in [`docs/en.md`](docs/en.md).

## Install

From Gladys: **Integrations** → external integrations store → **Monzo** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-monzo · Open in a codespace: https://codespaces.new/gboulvin/gladys-monzo

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-monzo:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
