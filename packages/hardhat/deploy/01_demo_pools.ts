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
 * Se ejecuta si el mercado no tiene pools o solo tiene parte de los de demostración (despliegue interrumpido):
 * en ese caso crea los que faltan. Omitir con: yarn deploy --tags core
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

    // Reanudable: si un despliegue anterior se interrumpió tras crear algunos pools de demostración,
    // se crean solo los que faltan con el mismo token. Si ya hay pools de equipo, no se toca nada.
    const pools = await env.read(market, { functionName: "getPools" });
    const isDemoPrefix = pools.every(
      (p, i) =>
        p.demo &&
        p.creator.toLowerCase() === deployer.toLowerCase() &&
        i < DEMO_POOLS.length &&
        p.reserveToken === DEMO_POOLS[i].token &&
        p.reserveMEUR === DEMO_POOLS[i].meur,
    );
    if (pools.length >= DEMO_POOLS.length || !isDemoPrefix) {
      console.log(`ℹ️  El mercado ya tiene ${pools.length} pools: se omiten los pools de demostración.`);
      return;
    }
    const pending = DEMO_POOLS.slice(pools.length);
    const totalToken = pending.reduce((s, p) => s + p.token, 0n);
    const totalMEUR = pending.reduce((s, p) => s + p.meur, 0n);

    let demo: { address: `0x${string}`; abi: typeof artifacts.DigitalAssetStreetToken.abi } | null = null;
    if (pools.length > 0) {
      demo = { address: pools[0].token, abi: artifacts.DigitalAssetStreetToken.abi };
      console.log(`♻️  Se reanudan los pools de demostración con DEMO ${demo.address} (${pools.length} ya creados)`);
    } else {
      // Si un despliegue anterior se interrumpió, se reutiliza el DEMO que el profesor aún conserva entero.
      // Si no, token nuevo: el suministro de un DEMO anterior ya está en pools antiguos.
      const previousDemo = env.getOrNull<typeof artifacts.DigitalAssetStreetToken.abi>("DemoToken");
      if (previousDemo) {
        const held = await env.read(previousDemo, { functionName: "balanceOf", args: [deployer] }).catch(() => 0n);
        if (held >= totalToken) demo = previousDemo;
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
    }

    // Solo se emite y se autoriza lo que falte (un intento anterior pudo haberlo hecho ya).
    const meurHeld = await env.read(meur, { functionName: "balanceOf", args: [deployer] });
    if (meurHeld < totalMEUR) {
      await env.execute(meur, { account: deployer, functionName: "mint", args: [deployer, totalMEUR - meurHeld] });
    }
    const meurAllowance = await env.read(meur, { functionName: "allowance", args: [deployer, market.address] });
    if (meurAllowance < totalMEUR) {
      await env.execute(meur, { account: deployer, functionName: "approve", args: [market.address, totalMEUR] });
    }
    const demoAllowance = await env.read(demo, { functionName: "allowance", args: [deployer, market.address] });
    if (demoAllowance < totalToken) {
      await env.execute(demo, { account: deployer, functionName: "approve", args: [market.address, totalToken] });
    }

    for (const [i, p] of DEMO_POOLS.entries()) {
      if (i < pools.length) continue;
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
