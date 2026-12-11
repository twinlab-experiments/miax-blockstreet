import { deployScript, artifacts } from "../rocketh/deploy.js";
import { EDITION } from "./00_deploy_digitalassetstreet.js";

/** Imagen del pase, servida por la dApp (packages/nextjs/public/nft). El owner puede cambiarla con setImageURI. */
const IMAGE_URI = "https://miax.truecrimeando.com/nft/digitalassetstreet-genesis.jpg";

/**
 * Pase NFT «DigitalAssetStreet Genesis» de la edición en uso.
 *
 * Lee los hitos y la fase del mercado desplegado. Si el pase existente apunta a otro mercado (edición nueva),
 * se despliega uno nuevo; si no, se reutiliza.
 *
 * Para añadirlo a una edición ya en marcha sin tocar mEUR ni el mercado:
 *   yarn deploy --network sepolia --tags Pass
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;
    const market = env.get<typeof artifacts.DigitalAssetStreetMarket.abi>("DigitalAssetStreetMarket");

    const previous = env.getOrNull<typeof artifacts.DigitalAssetStreetPass.abi>("DigitalAssetStreetPass");
    let otherMarket = false;
    if (previous) {
      try {
        const linked = await env.read(previous, { functionName: "market" });
        otherMarket = linked.toLowerCase() !== market.address.toLowerCase();
      } catch {
        otherMarket = true;
      }
    }

    const networkName = env.network.chain.id === 11155111 ? "Sepolia" : env.network.chain.name;
    const pass = await env.deploy(
      "DigitalAssetStreetPass",
      {
        account: deployer,
        artifact: artifacts.DigitalAssetStreetPass,
        args: [deployer, market.address, EDITION, networkName, IMAGE_URI],
      },
      { alwaysOverride: otherMarket },
    );

    console.log(`🎟️  DigitalAssetStreetPass:     ${pass.address}`);
  },
  { tags: ["DigitalAssetStreet", "Pass"] },
);
