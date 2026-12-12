# MIAX Digital Asset Street · Guion de la clase

Guion para impartir el taller con la **versión 2** de la dApp (Sepolia). Parte de la
[guía de ensayo](guia-ensayo.html) (20 pasos con dos wallets) adaptada a un aula: sin la prueba de
orden caducada ni la pausa, y con muchos alumnos operando a la vez. La primera edición se impartió el
**10 de diciembre de 2026** (MIAX14 Genesis Edition) con la versión 1; lo aprendido entonces está al
final.

dApp: <https://miax.truecrimeando.com>

## Qué cambia en la versión 2

- **Sin fase de lanzamiento:** el mercado está abierto desde el despliegue y cada equipo crea su
  mercado en Factory cuando quiera. Ya no hay «Abrir mercado».
- **Cierre reversible:** «Cerrar mercado» fija el bloque de corte y permite retirar la liquidez;
  «Reabrir mercado» vuelve a abrirlo y cada emisor repone la liquidez desde Portfolio.
- **Pase NFT en cualquier momento** con los tres hitos, o con una **excepción** que el alumno solicita y
  el profesor concede en Control Room. Los hitos del taller del 10 de diciembre (mercado v1) siguen
  contando.
- **Galería de pases** en la página «Pases», con un enlace para compartir cada pase y la
  verificación en Blockscout y Etherscan.
- **Gas desde el faucet:** cada alumno obtiene su ETH de prueba en el faucet de Sepolia, sin esperar al
  profesor.

## Antes de la clase

- **Despliegue:** el mercado v2 de Sepolia se reutiliza entre clases; si quedó cerrado, se reabre en
  Control Room. Una edición con la ficha de cierre vacía requiere contratos nuevos: `yarn deploy
  --network sepolia` reutiliza los existentes mientras no cambien el código ni los argumentos, así que
  hay que prepararla con antelación.
- **Gas de los alumnos:** pídeles que recarguen en el faucet (<https://sepolia-faucet.pk910.de/>) antes
  de la clase. Este faucet funciona minando en el navegador, no deja reclamar menos de **0,05 SepETH** y
  tarda varios minutos. Ten ETH de reserva para enviar 0,05 a quien no lo consiga.
- **Saldos del profesor:** al menos **1.000 mEUR** para su pool y **500 DEMO** para el Market Shock.
  Cada wallet reclama mEUR una sola vez y el contrato mEUR es el mismo que en la primera edición, así
  que no se puede volver a reclamar.
- **Remix** abierto en la pantalla proyectada y la dApp en **modo proyector** (interruptor de la cabecera).

## Fase 0 · Preparación del profesor

| # | Dónde | Acción | Qué debe pasar |
|---|---|---|---|
| 1 | Inicio | Conectar la cuenta del profesor en **Sepolia** | Píldora verde «MERCADO ABIERTO» (si no, «Reabrir mercado» en Control Room) y al menos 1.000 mEUR |
| 2 | Remix | Abrir Remix proyectado y activar el modo proyector en la dApp | — |

## Fase 1 · Alta de los alumnos

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 3 | Alumnos | Faucet | Pegar su dirección, «Start Mining» hasta **0,05 SepETH**, «Stop Mining» y reclamar | En Inicio, el recuadro «ETH de prueba (gas)» deja de marcar 0 |
| 4 | Alumnos | Inicio | Conectar la wallet en Sepolia y «Reclamar 10.000 mEUR» | Saldo de 10.000 mEUR; un segundo intento falla |

## Fase 2 · Factory (en directo)

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 5 | Profesor | Remix | Desplegar `DigitalAssetStreetToken` («Solar Capacity», «SOLAR») desde «Paso previo · Crear el ERC-20 en Remix» de Factory. **Antes de confirmar, comprobar que MetaMask dice Red: Sepolia** | 10.000 SOLAR en la wallet del profesor |
| 6 | Profesor | Factory | Pegar la dirección, profundidad 1.000/1.000, autorizar los dos activos y «Crear mercado» | SOLAR aparece en Markets como «Mi equipo» y se puede operar desde ese momento |
| 7 | Emisores | Remix y Factory | Desplegar su token y crear su mercado (en cualquier momento mientras el mercado esté abierto) | Su mercado aparece en Markets y en la cinta; hito «Mercado del equipo abierto» |

## Fase 3 · Trading

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 8 | Alumnos | Markets → SOLAR (o un mercado ajeno) | Comprar **100 mEUR**: «Paso 1 de 2 · Autorizar» y después «Paso 2 de 2 · Comprar» | Solo el **primer** comprador recibe 90,9091 SOLAR; los siguientes reciben menos porque el precio sube |
| 9 | Alumnos | Swap, mismo pool | Vender el **50 %** | Hitos de compra y venta en el Passport |

## Fase 4 · Market Shock

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 10 | Profesor | Swap, pool #2 (Shock) | Vender **500 DEMO** | Si nadie ha operado antes en ese pool: 333,33 mEUR y el precio cae a 0,4444 en la cinta |

## Fase 5 · Pase NFT

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 11 | Alumnos con los tres hitos | Inicio | «RECLAMAR NFT»; después «Ver pase» y «Ver en la galería» | Passport 4/4; el pase aparece en «Pases» con la insignia «Tu pase» |
| 12 | Alumnos sin algún hito (p. ej. analistas sin mercado propio) | Inicio | «Solicitar excepción» | El botón pasa a «Excepción solicitada» |
| 13 | Profesor | Control Room | Revisar la tabla de progreso y pulsar «Conceder» (o «Rechazar») en cada fila «Solicitada» | La cabecera cuenta las solicitudes pendientes; al conceder, el alumno ya puede reclamar su pase |

El pase se puede reclamar con el mercado abierto o cerrado, también después de la clase.

## Fase 6 · Ficha provisional

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 14 | Todos | Cierre | Abrir la ficha | Marcada «Provisional: el mercado aún no ha cerrado»; se actualiza sola tras cada operación |

## Fase 7 · Closing Bell

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 15 | Profesor | Control Room | «🔔 Cerrar mercado (Closing Bell)» y confirmar | Píldora «MERCADO CERRADO»; la ficha pasa a «Al cierre · bloque de corte #N» y nadie puede operar |
| 16 | Profesor y emisores | Portfolio | «Retirar reservas remanentes» del pool propio | En Markets, el pool pasa a «Reservas retiradas»; la ficha conserva el precio al corte |
| 17 | Profesor | Cierre y Control Room | «Copiar ficha», pegarla en el chat y «Descargar CSV»; en Control Room, «Exportar CSV» del progreso | Tablas de mercados y participantes, con el profesor fuera del ranking; el CSV de progreso incluye hitos, excepción, solicitud y pase |

## Fase 8 · Reapertura (opcional)

Para seguir practicando tras el cierre o preparar la siguiente sesión.

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 18 | Profesor | Control Room | «🔔 Reabrir mercado (Opening Bell)» | Vuelve la píldora verde «MERCADO ABIERTO»; la ficha vuelve a ser provisional |
| 19 | Emisores | Portfolio | En su pool retirado: elegir profundidad, autorizar token y mEUR y «3. Reabrir mi mercado (precio 1)» | El pool vuelve a Markets a precio 1 y conserva su volumen y operaciones anteriores |

Si se cierra otra vez, la ficha se calcula con el último bloque de corte.

## Cifras de referencia (pool de 1.000/1.000 sin otras operaciones)

- Compra de 100 mEUR: **90,9091** tokens, precio medio **1,10**.
- Venta de la mitad (45,4545 tokens): **52,38** mEUR recuperados.
- Venta de 500 DEMO en el pool Shock: **333,33** mEUR; precio marginal **0,4444**.
- Tras esa compra y esa venta, precio al corte **1,0975** (+9,75 %) y resultado marginal del alumno
  **+2,27** mEUR (52,38 + 45,45 × 1,0975 − 100).
- Al reabrir con 1.000/1.000 el pool parte de nuevo de precio 1, así que la primera compra de 100 mEUR
  vuelve a dar 90,9091 tokens.

Con muchos alumnos, estas cifras solo salen en la primera operación de cada pool; a partir de ahí
la referencia es la propia ficha de cierre.

## Lecciones de la primera edición (10 de diciembre de 2026, versión 1)

- **Remix y la red:** MetaMask puede quedarse en Ethereum mainnet para Remix aunque la dApp esté en
  Sepolia (en el ensayo pidió una comisión de 13,33 USD). Cancelar y cambiar a Sepolia la red
  del sitio de Remix en MetaMask antes de desplegar.
- **Swap en dos pasos:** autorizar no es comprar. La interfaz lo muestra como «Paso 1 de 2» y
  «Paso 2 de 2», y la notificación de la autorización recuerda que falta ejecutar la orden; aun así,
  conviene decirlo en voz alta.
- **Gas:** en la versión 1 el profesor enviaba 0,02 ETH a cada alumno que pegaba su dirección en el
  chat. Ahora cada alumno usa el faucet; conviene dejarle tiempo, porque el minado tarda varios minutos.
- **Profesor fuera del ranking:** sus operaciones de demostración (Market Shock) aparecen en una
  línea aparte de la ficha.
- **Analistas sin mercado propio:** en la versión 1 el pase solo se reclamaba tras el cierre, y a quien
  le faltaba un hito dependía de que el profesor le concediera una excepción por su cuenta. En la
  versión 2 el alumno la solicita desde Inicio y lo reclama en cualquier momento.
- **Cierre:** en la versión 1 cerrar era definitivo y obligaba a desplegar de nuevo. En la versión 2 se
  reabre desde Control Room y la liquidez se repone desde Portfolio.
