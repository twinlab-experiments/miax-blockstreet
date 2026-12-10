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
 * Cada ejecución crea una edición nueva (`alwaysOverride`): cerrar un mercado es irreversible, así que
 * reutilizar los contratos de una sesión anterior dejaría la clase en fase Closed.
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const meur = await env.deploy(
      "MIAXEuro",
      { account: deployer, artifact: artifacts.MIAXEuro, args: [deployer, EDITION] },
      { alwaysOverride: true },
    );

    const market = await env.deploy(
      "DigitalAssetStreetMarket",
      { account: deployer, artifact: artifacts.DigitalAssetStreetMarket, args: [deployer, meur.address] },
      { alwaysOverride: true },
    );

    console.log(`💶 MIAXEuro (mEUR):     ${meur.address}`);
    console.log(`🏛️  DigitalAssetStreetMarket:   ${market.address}`);
  },
  { tags: ["DigitalAssetStreet", "core"] },
);
