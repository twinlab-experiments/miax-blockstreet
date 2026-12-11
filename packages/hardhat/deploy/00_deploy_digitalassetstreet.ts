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
 * rocketh reutiliza cada contrato mientras no cambien su código ni sus argumentos: una versión nueva del
 * mercado (p. ej. la v2, con cierre reversible) se despliega sola y mEUR se conserva con sus saldos.
 * Una edición nueva (otro EDITION) despliega también un mEUR nuevo.
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const meur = await env.deploy("MIAXEuro", {
      account: deployer,
      artifact: artifacts.MIAXEuro,
      args: [deployer, EDITION],
    });

    const market = await env.deploy("DigitalAssetStreetMarket", {
      account: deployer,
      artifact: artifacts.DigitalAssetStreetMarket,
      args: [deployer, meur.address],
    });

    console.log(`💶 MIAXEuro (mEUR):     ${meur.address}`);
    console.log(`🏛️  DigitalAssetStreetMarket:   ${market.address}`);
  },
  { tags: ["DigitalAssetStreet", "core"] },
);
