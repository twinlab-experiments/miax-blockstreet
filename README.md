# MIAX Digital Asset Street · Genesis Edition

> Where Blockchain Meets Wall Street — Build it. Mint it. Trade it.

dApp educativa de TwinLab para el **MIAX14 · Genesis Edition** (en la especificación, «DigitalAssetStreet Challenge»; ver `docs/roadmap.md` sobre el cambio de nombre)
(taller del 10 de diciembre de 2026, red **Sepolia**).

Cada pareja despliega su ERC-20, abre un mercado propio contra **MIAX Euro (mEUR)** y opera
en los mercados de sus compañeros con un AMM de producto constante sin comisión. Al cierre,
cada participante con sus cuatro hitos reclama el pase NFT *DigitalAssetStreet Genesis*.

## Documentación

- [`docs/roadmap.md`](docs/roadmap.md): decisiones, alcance del MVP y versiones siguientes.
- [`docs/guion-clase.md`](docs/guion-clase.md): guion de la clase del 10/12/2026, paso a paso, con cifras de referencia y lecciones.
- [`docs/guia-ensayo.html`](docs/guia-ensayo.html): guía interactiva de ensayo (16 pasos con dos wallets); se abre en el navegador y guarda el avance.
- [`docs/MIAX DigitalAssetStreet · Ficha de entrega y manual del alumno.docx`](<docs/MIAX DigitalAssetStreet · Ficha de entrega y manual del alumno.docx>): manual paso a paso y ficha de entrega para evaluar (12 pasos puntuados sobre 10, desde crear la wallet hasta reclamar el pase NFT).
- [`docs/`](docs/): especificación funcional de la dApp (v1.1) y guion docente del taller.

## Despliegue en Sepolia (MIAX14 Genesis Edition)

| Contrato | Dirección |
|---|---|
| MIAXEuro (mEUR) | [`0x9eb38bee90df0435a1e58bcffb1b3234f2880453`](https://sepolia.etherscan.io/address/0x9eb38bee90df0435a1e58bcffb1b3234f2880453) |
| DigitalAssetStreetMarket | [`0xe9147ce4724c44ae5669ad6e98f7959d35343879`](https://sepolia.etherscan.io/address/0xe9147ce4724c44ae5669ad6e98f7959d35343879) |
| DemoToken (DEMO) | [`0x8ef03c36e38baf45298b510513eb6a78262782de`](https://sepolia.etherscan.io/address/0x8ef03c36e38baf45298b510513eb6a78262782de) |

Owner (profesor): `0xd9F1350D286c7FA23648d68eb80811370AC68B9e`. Pools de demostración: #0 A 1.000/1.000, #1 B 5.000/5.000, #2 Shock 1.000/1.000.
Edición limpia desplegada el 10/12/2026 tras el ensayo. `yarn deploy --network sepolia` crea una edición nueva solo si la desplegada ya está cerrada; si se interrumpe, al relanzarlo continúa donde lo dejó.
**Pase NFT** (`DigitalAssetStreetPass`, colección *DigitalAssetStreet Genesis*): ERC-721 intransferible (ERC-5192) con metadatos en cadena. Se reclama en Inicio con el mercado cerrado y los tres hitos (pool, compra y venta en un mercado ajeno), o con una excepción docente concedida en Control Room. Para añadirlo a una edición en marcha sin tocar mEUR ni el mercado: `yarn deploy --network sepolia --tags Pass`. La imagen se sirve desde `packages/nextjs/public/nft/`.
**dApp publicada:** https://miax.truecrimeando.com (Vercel, despliegue automático desde `main`).
> Usar siempre un dominio propio: en subdominios de servicios gratuitos (`*.vercel.app`, `*.github.io`, túneles) MetaMask muestra una alerta de phishing al conectar.
Para usar la dApp contra Sepolia en local: `NEXT_PUBLIC_TARGET_NETWORK=sepolia` en `packages/nextjs/.env.local`.

## Estructura

Basado en [Scaffold-ETH 2](https://scaffoldeth.io/) (ver [`README.se2.md`](README.se2.md)).

```
packages/hardhat/   Contratos Solidity, tests y despliegue (Hardhat 3 + hardhat-deploy)
packages/nextjs/    dApp (Next.js, wagmi/viem, RainbowKit)
docs/               Especificación, guion y hoja de ruta
.claude/ .agents/   Skills para agentes (Alchemy, Scaffold-ETH: SIWE, ERC-721, Ponder...)
```

## Puesta en marcha

Requisitos: Node ≥ 20 y Yarn (incluido en `.yarn/releases`, usar `corepack enable` o `node .yarn/releases/yarn-*.cjs`).

```bash
yarn install
yarn chain      # nodo local (terminal 1)
yarn deploy     # despliega contratos en local (terminal 2)
yarn start      # dApp en http://localhost:3000 (terminal 3)
yarn test       # tests de contratos
```

Variables de entorno (no se suben al repositorio):

| Fichero | Variable | Uso |
|---|---|---|
| `packages/hardhat/.env` | `ALCHEMY_API_KEY`, `ETHERSCAN_API_KEY` | Despliegue y verificación en Sepolia |
| `packages/nextjs/.env.local` | `NEXT_PUBLIC_ALCHEMY_API_KEY` | RPC de la dApp (restringir dominios en el dashboard de Alchemy) |

Para obtener la clave de Alchemy desde terminal: `npm i -g @alchemy/cli`, `alchemy auth login` y `alchemy apps select`.

## Aviso

Todos los saldos son ficticios. mEUR es un token de prueba sin convertibilidad y solo se usa en Sepolia.
El pase NFT es un recuerdo del laboratorio, sin valor de acreditación académica oficial.
