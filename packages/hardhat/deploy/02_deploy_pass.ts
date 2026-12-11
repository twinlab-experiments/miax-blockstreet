import { deployScript, artifacts } from "../rocketh/deploy.js";
import { EDITION } from "./00_deploy_digitalassetstreet.js";

/** Imagen del pase, servida por la dApp (packages/nextjs/public/nft). El owner puede cambiarla con setImageURI. */
const IMAGE_URI = "https://miax.truecrimeando.com/nft/digitalassetstreet-genesis.jpg";

/**
 * Mercados anteriores de la edición cuyos hitos siguen contando para el pase, por red.
 * Sepolia: mercado v1 del taller del 10/12/2026 (fase Launch obligatoria y cierre definitivo).
 */
const LEGACY_MARKETS: Record<number, `0x${string}`[]> = {
  11155111: ["0xe9147ce4724c44ae5669ad6e98f7959d35343879"],
};

/**
 * Pase NFT «DigitalAssetStreet Genesis» de la edición en uso.
 *
 * Cuenta los hitos del mercado desplegado y de los mercados anteriores de la edición. Si el pase existente
 * no incluye el mercado actual, se despliega uno nuevo; si lo incluye, se reutiliza.
 *
 *   yarn deploy --network sepolia --tags Pass
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;
    const market = env.get<typeof artifacts.DigitalAssetStreetMarket.abi>("DigitalAssetStreetMarket");
    const markets = [...(LEGACY_MARKETS[env.network.chain.id] ?? []), market.address];

    const previous = env.getOrNull<typeof artifacts.DigitalAssetStreetPass.abi>("DigitalAssetStreetPass");
    let stale = false;
    if (previous) {
      try {
        const linked = (await env.read(previous, { functionName: "getMarkets" })).map(a => a.toLowerCase());
        stale = markets.some(m => !linked.includes(m.toLowerCase()));
      } catch {
        stale = true;
      }
    }

    const networkName = env.network.chain.id === 11155111 ? "Sepolia" : env.network.chain.name;
    const pass = await env.deploy(
      "DigitalAssetStreetPass",
      {
        account: deployer,
        artifact: artifacts.DigitalAssetStreetPass,
        args: [deployer, markets, EDITION, networkName, IMAGE_URI],
      },
      { alwaysOverride: stale },
    );

    console.log(`🎟️  DigitalAssetStreetPass:     ${pass.address}`);
    console.log(`   Mercados con hitos: ${markets.join(", ")}`);
  },
  { tags: ["DigitalAssetStreet", "Pass"], dependencies: ["core"] },
);
