# MIAX Digital Asset Street · Guion de la clase

Guion seguido en el taller del **10 de diciembre de 2026** (MIAX14 Genesis Edition, Sepolia), sobre
una edición limpia de los contratos. Parte de la [guía de ensayo](guia-ensayo.html) (entonces 16 pasos con dos
wallets; hoy son 20, adaptados a la versión 2) adaptada a un aula: sin la prueba de orden caducada ni la pausa, y con muchos alumnos
operando a la vez.

dApp: <https://miax.truecrimeando.com>

## Antes de la clase

- **Edición limpia desplegada** (`yarn deploy --network sepolia`): fase *Token Launch*, tres pools de
  demostración a precio 1 y ficha de cierre vacía. Si la edición anterior está cerrada, el despliegue
  crea una nueva; si no, reutiliza la actual.
- **Gas para repartir:** unos 0,02 ETH de Sepolia por alumno (con 5 ETH alcanza para más de 200).
- **DEMO para el Market Shock:** el profesor conserva 3.000 DEMO tras crear los pools de demostración.
- **Remix** abierto en la pantalla proyectada y la dApp en **modo proyector** (interruptor de la cabecera).

## Fase 0 · Preparación del profesor

| # | Dónde | Acción | Qué debe pasar |
|---|---|---|---|
| 1 | Inicio | Conectar la cuenta del profesor en **Sepolia** y «Reclamar 10.000 mEUR» | Saldo de 10.000 mEUR, necesarios para aportar al pool |
| 2 | Remix | Abrir Remix proyectado y activar el modo proyector en la dApp | — |

## Fase 1 · Alta de los alumnos

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 3 | Alumnos | Inicio | Conectar la wallet en Sepolia, «Copiar dirección» y pegarla en el chat | — |
| 4 | Profesor | MetaMask | Enviar **0,02 ETH** de Sepolia a cada dirección | El recuadro de gas del alumno pasa de 0 a 0,02 |
| 5 | Alumnos | Inicio | «Reclamar 10.000 mEUR» | Primer hito del Passport; un segundo intento falla |

## Fase 2 · Factory (en directo)

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 6 | Profesor | Remix | Desplegar `DigitalAssetStreetToken` («Solar Capacity», «SOLAR»). **Antes de confirmar, comprobar que MetaMask dice Red: Sepolia** | 10.000 SOLAR en la wallet del profesor |
| 7 | Profesor | Factory | Pegar la dirección, profundidad 1.000/1.000, autorizar los dos activos y «Crear mercado» | SOLAR aparece en Markets como «Mi equipo» |
| 8 | Alumnos (opcional) | Remix y Factory | Desplegar su token, pasar la dirección por el chat y crear su pool | Su mercado aparece en Markets y en la cinta; hito «Mercado del equipo abierto» |

## Fase 3 · Opening Bell

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 9 | Profesor | Control Room | «Abrir mercado» | Píldora verde «MERCADO ABIERTO» |

## Fase 4 · Trading

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 10 | Alumnos | Markets → SOLAR | Comprar **100 mEUR**: «Paso 1 de 2 · Autorizar» y después «Paso 2 de 2 · Comprar» | Solo el **primer** comprador recibe 90,9091 SOLAR; los siguientes reciben menos porque el precio sube |
| 11 | Alumnos | Swap, mismo pool | Vender el **50 %** | Hitos de compra y venta en el Passport |

## Fase 5 · Market Shock

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 12 | Profesor | Swap, pool #2 (Shock) | Vender **500 DEMO** | Si nadie ha operado antes en ese pool: 333,33 mEUR y el precio cae a 0,4444 en la cinta |

## Fase 6 · Ficha provisional

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 13 | Todos | Cierre | Abrir la ficha | Marcada como **Provisional**; se actualiza sola tras cada operación |

## Fase 7 · Closing Bell (irreversible)

| # | Quién | Dónde | Acción | Qué debe pasar |
|---|---|---|---|---|
| 14 | Profesor | Control Room | «Cerrar mercado» | Ficha **Definitiva · bloque de corte #N**; los alumnos ven 4/4 en el Passport |
| 15 | Profesor | Portfolio | «Retirar reservas remanentes» del pool propio | En Markets, el pool pasa a «Reservas retiradas»; la ficha conserva el precio al corte |
| 16 | Profesor | Cierre | «Copiar ficha», pegarla en el chat y «Descargar CSV» | Tablas de mercados y participantes, con el profesor fuera del ranking |

## Cifras de referencia (pool de 1.000/1.000 sin otras operaciones)

- Compra de 100 mEUR: **90,9091** tokens, precio medio **1,10**.
- Venta de la mitad (45,4545 tokens): **52,38** mEUR recuperados.
- Venta de 500 DEMO en el pool Shock: **333,33** mEUR; precio marginal **0,4444**.
- Tras esa compra y esa venta, precio al corte **1,0975** (+9,75 %) y resultado marginal del alumno
  **+2,27** mEUR (52,38 + 45,45 × 1,0975 − 100).

Con muchos alumnos, estas cifras solo salen en la primera operación de cada pool; a partir de ahí
la referencia es la propia ficha de cierre.

## Lecciones del ensayo y de la clase

- **Remix y la red:** MetaMask puede quedarse en Ethereum mainnet para Remix aunque la dApp esté en
  Sepolia (en el ensayo pidió una comisión de 13,33 USD). Cancelar y cambiar a Sepolia la red
  del sitio de Remix en MetaMask antes de desplegar.
- **Swap en dos pasos:** autorizar no es comprar. La interfaz lo muestra como «Paso 1 de 2» y
  «Paso 2 de 2», y la notificación de la autorización recuerda que falta ejecutar la orden; aun así,
  conviene decirlo en voz alta.
- **Gas bajo demanda:** el botón «Copiar dirección» de Inicio evita errores al pegar la dirección en
  el chat.
- **Profesor fuera del ranking:** sus operaciones de demostración (Market Shock) aparecen en una
  línea aparte de la ficha.
- **Cerrar el mercado es definitivo** para la edición; para otra clase basta con volver a desplegar.
