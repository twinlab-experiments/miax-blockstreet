import { deployScript, artifacts } from "../rocketh/deploy.js";

/** Identificador de la edición. Una edición nueva = un despliegue nuevo. */
export const EDITION = "MIAX14 Genesis Edition";

/**
 * Despliega los contratos comunes de la clase:
 *  - MIAXEuro (mEUR): asignación única de 10.000 por wallet.
 *  - BlockStreetMarket: registro de mercados y motor de producto constante.
 *
 * El `deployer` (cuenta del profesor) queda como owner de ambos.
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const meur = await env.deploy("MIAXEuro", {
      account: deployer,
      artifact: artifacts.MIAXEuro,
      args: [deployer, EDITION],
    });

    const market = await env.deploy("BlockStreetMarket", {
      account: deployer,
      artifact: artifacts.BlockStreetMarket,
      args: [deployer, meur.address],
    });

    console.log(`💶 MIAXEuro (mEUR):     ${meur.address}`);
    console.log(`🏛️  BlockStreetMarket:   ${market.address}`);
  },
  { tags: ["BlockStreet", "core"] },
);
