import { deployScript, artifacts } from "../rocketh/deploy.js";

/** Identificador de la edición. Una edición nueva = un despliegue nuevo. */
export const EDITION = "MIAX14 Genesis Edition";

/**
 * Despliega los contratos comunes de la clase:
 *  - MIAXEuro (mEUR): asignación única de 10.000 por wallet.
 *  - DigitalAssetStreetMarket: registro de mercados y motor de producto constante.
 *
 * El `deployer` (cuenta del profesor) queda como owner de ambos.
 *
 * Si la edición desplegada ya está cerrada (fase Closed), se despliega una nueva: cerrar un mercado es
 * irreversible. Si sigue abierta, se reutiliza; así un despliegue interrumpido se puede reanudar sin crear
 * contratos de más.
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const previous = env.getOrNull<typeof artifacts.DigitalAssetStreetMarket.abi>("DigitalAssetStreetMarket");
    let closed = false;
    if (previous) {
      try {
        closed = (await env.read(previous, { functionName: "phase" })) === 2;
      } catch {
        // Despliegue anterior inaccesible (p. ej. red local reiniciada): rocketh lo volverá a desplegar.
      }
    }
    if (closed) console.log("🔁 La edición anterior está cerrada: se despliega una edición nueva.");

    const meur = await env.deploy(
      "MIAXEuro",
      { account: deployer, artifact: artifacts.MIAXEuro, args: [deployer, EDITION] },
      { alwaysOverride: closed },
    );

    const market = await env.deploy(
      "DigitalAssetStreetMarket",
      { account: deployer, artifact: artifacts.DigitalAssetStreetMarket, args: [deployer, meur.address] },
      { alwaysOverride: closed },
    );

    console.log(`💶 MIAXEuro (mEUR):     ${meur.address}`);
    console.log(`🏛️  DigitalAssetStreetMarket:   ${market.address}`);
  },
  { tags: ["DigitalAssetStreet", "core"] },
);
