import { parseEther } from "viem";
import { deployScript, artifacts } from "../rocketh/deploy.js";

/**
 * Pools de referencia del profesor (guion docente):
 *  - #A 1.000 / 1.000   primera cotización (pool poco profundo)
 *  - #B 5.000 / 5.000   primera cotización (mismo activo, más profundidad)
 *  - #Shock 1.000/1.000 reservado para el Market Shock (venta de 500 tokens)
 *
 * Los tres usan el mismo token de demostración (DEMO) y se distinguen por identificador de pool.
 * Del suministro de 10.000 DEMO se aportan 7.000 y el profesor conserva 3.000 para el Market Shock.
 *
 * Se ejecuta solo si el mercado aún no tiene pools. Omitir con: yarn deploy --tags core
 */
const DEMO_POOLS = [
  { label: "A", token: parseEther("1000"), meur: parseEther("1000") },
  { label: "B", token: parseEther("5000"), meur: parseEther("5000") },
  { label: "Shock", token: parseEther("1000"), meur: parseEther("1000") },
] as const;

export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;
    const meur = env.get<typeof artifacts.MIAXEuro.abi>("MIAXEuro");
    const market = env.get<typeof artifacts.DigitalAssetStreetMarket.abi>("DigitalAssetStreetMarket");

    const existing = await env.read(market, { functionName: "poolCount" });
    if (existing > 0n) {
      console.log(`ℹ️  El mercado ya tiene ${existing} pools: se omiten los pools de demostración.`);
      return;
    }

    const totalToken = DEMO_POOLS.reduce((s, p) => s + p.token, 0n);
    const totalMEUR = DEMO_POOLS.reduce((s, p) => s + p.meur, 0n);

    // Si un despliegue anterior se interrumpió, se reutiliza el DEMO que el profesor aún conserva entero.
    // Si no, token nuevo: el suministro de un DEMO anterior ya está en pools antiguos.
    const previousDemo = env.getOrNull<typeof artifacts.DigitalAssetStreetToken.abi>("DemoToken");
    let demo = previousDemo;
    if (previousDemo) {
      const held = await env.read(previousDemo, { functionName: "balanceOf", args: [deployer] }).catch(() => 0n);
      if (held < totalToken) demo = null;
    }
    if (demo) {
      console.log(`♻️  Se reutiliza DemoToken ${demo.address}`);
    } else {
      demo = await env.deploy(
        "DemoToken",
        { account: deployer, artifact: artifacts.DigitalAssetStreetToken, args: ["DigitalAssetStreet Demo", "DEMO"] },
        { alwaysOverride: true },
      );
    }

    // Solo se emite lo que falte (un intento anterior pudo haber emitido ya los mEUR de los pools).
    const meurHeld = await env.read(meur, { functionName: "balanceOf", args: [deployer] });
    if (meurHeld < totalMEUR) {
      await env.execute(meur, { account: deployer, functionName: "mint", args: [deployer, totalMEUR - meurHeld] });
    }
    await env.execute(meur, { account: deployer, functionName: "approve", args: [market.address, totalMEUR] });
    await env.execute(demo, { account: deployer, functionName: "approve", args: [market.address, totalToken] });

    for (const [i, p] of DEMO_POOLS.entries()) {
      await env.execute(market, {
        account: deployer,
        functionName: "createDemoPool",
        args: [demo.address, p.token, p.meur],
      });
      console.log(`📈 Pool demo #${i} (${p.label}): ${p.token / 10n ** 18n} DEMO / ${p.meur / 10n ** 18n} mEUR`);
    }
  },
  { tags: ["DigitalAssetStreet", "demo"], dependencies: ["core"] },
);
