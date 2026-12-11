import { expect } from "chai";
import { network } from "hardhat";
import { parseEther, formatEther, MaxUint256 } from "ethers";
import { loadAndExecuteDeploymentsFromFiles } from "../rocketh/environment.js";

const { provider, networkHelpers, ethers } = await network.create();

const E = (v: string | number) => parseEther(String(v));
/** Formatea wei a número con 4 decimales, para comparar con las cifras del guion. */
const f4 = (wei: bigint) => Number(Number(formatEther(wei)).toFixed(4));
const FAR = 2n ** 40n; // deadline lejano

/** Fórmula de la especificación, en TypeScript, como referencia independiente del contrato. */
const amountOut = (amountIn: bigint, reserveIn: bigint, reserveOut: bigint) =>
  (amountIn * reserveOut) / (reserveIn + amountIn);

enum Phase {
  Open,
  Closed,
}

async function deployFixture() {
  const [teacher, emisorA, analistaA, emisorB, alumno1, alumno2, outsider] = await ethers.getSigners();

  const meur = await ethers.deployContract("MIAXEuro", [teacher.address, "MIAX14 Genesis Edition"]);
  const market = await ethers.deployContract("DigitalAssetStreetMarket", [teacher.address, await meur.getAddress()]);
  const marketAddr = await market.getAddress();

  // Todos los alumnos reclaman su asignación y autorizan al mercado.
  for (const s of [emisorA, analistaA, emisorB, alumno1, alumno2]) {
    await meur.connect(s).claim();
    await meur.connect(s).approve(marketAddr, MaxUint256);
  }

  // Cada emisor despliega su ERC-20 con la plantilla (como en Remix).
  const solar = await ethers.deployContract("DigitalAssetStreetToken", ["Solar Capacity", "SOLAR"], emisorA);
  const wind = await ethers.deployContract("DigitalAssetStreetToken", ["Wind Power", "WIND"], emisorB);
  await solar.connect(emisorA).approve(marketAddr, MaxUint256);
  await wind.connect(emisorB).approve(marketAddr, MaxUint256);

  return { meur, market, marketAddr, solar, wind, teacher, emisorA, analistaA, emisorB, alumno1, alumno2, outsider };
}

/** Escenario con dos mercados de equipo abiertos (SOLAR 1.000/1.000 y WIND 2.000/2.000). */
async function openMarketsFixture() {
  const ctx = await deployFixture();
  const { market, solar, wind, emisorA, emisorB, teacher } = ctx;
  await market.connect(emisorA).createPool(await solar.getAddress(), E(1000)); // pool 0
  await market.connect(emisorB).createPool(await wind.getAddress(), E(2000)); // pool 1
  void teacher;
  return ctx;
}

/** Pool de demostración del profesor con reservas x/y. Devuelve su id. */
async function demoPool(ctx: Awaited<ReturnType<typeof deployFixture>>, x: string, y: string) {
  const { meur, market, marketAddr, teacher } = ctx;
  const demo = await ethers.deployContract("DigitalAssetStreetToken", ["DigitalAssetStreet Demo", "DEMO"], teacher);
  await meur.connect(teacher).mint(teacher.address, E(y));
  await meur.connect(teacher).approve(marketAddr, MaxUint256);
  await demo.connect(teacher).approve(marketAddr, MaxUint256);
  const id = await market.poolCount();
  await market.connect(teacher).createDemoPool(await demo.getAddress(), E(x), E(y));
  return { id, demo };
}

describe("MIAXEuro (mEUR)", function () {
  it("01 · una wallet solo recibe 10.000 mEUR una vez", async function () {
    const { meur, alumno1, outsider } = await networkHelpers.loadFixture(deployFixture);
    expect(await meur.balanceOf(alumno1.address)).to.equal(E(10_000));
    await expect(meur.connect(alumno1).claim()).to.be.revertedWithCustomError(meur, "AlreadyClaimed");
    expect(await meur.balanceOf(alumno1.address)).to.equal(E(10_000));

    await meur.connect(outsider).claim();
    expect(await meur.hasClaimed(outsider.address)).to.equal(true);
  });

  it("solo el profesor puede emitir mEUR adicionales para demostraciones", async function () {
    const { meur, alumno1 } = await networkHelpers.loadFixture(deployFixture);
    await expect(meur.connect(alumno1).mint(alumno1.address, 1n)).to.be.revertedWithCustomError(
      meur,
      "OwnableUnauthorizedAccount",
    );
  });
});

describe("DigitalAssetStreetMarket · Factory", function () {
  it("02 · crear un pool 1.000/1.000 deja 9.000 de cada activo al emisor", async function () {
    const { market, meur, solar, emisorA } = await networkHelpers.loadFixture(deployFixture);
    await expect(market.connect(emisorA).createPool(await solar.getAddress(), E(1000)))
      .to.emit(market, "PoolCreated")
      .withArgs(0n, await solar.getAddress(), emisorA.address, false, E(1000), E(1000));

    expect(await solar.balanceOf(emisorA.address)).to.equal(E(9000));
    expect(await meur.balanceOf(emisorA.address)).to.equal(E(9000));
    expect(await market.spotPrice(0)).to.equal(E(1));
    const [exists, id] = await market.poolOfCreator(emisorA.address);
    expect(exists).to.equal(true);
    expect(id).to.equal(0n);
  });

  it("02 · una segunda creación para el mismo emisor se rechaza", async function () {
    const { market, solar, emisorA } = await networkHelpers.loadFixture(deployFixture);
    await market.connect(emisorA).createPool(await solar.getAddress(), E(1000));
    const other = await ethers.deployContract("DigitalAssetStreetToken", ["Otro", "OTRO"], emisorA);
    await other.connect(emisorA).approve(await market.getAddress(), MaxUint256);
    await expect(market.connect(emisorA).createPool(await other.getAddress(), E(1000)))
      .to.be.revertedWithCustomError(market, "CreatorAlreadyHasPool")
      .withArgs(0n);
  });

  it("una dirección de token duplicada remite al mercado existente", async function () {
    const { market, solar, emisorA, analistaA } = await networkHelpers.loadFixture(deployFixture);
    await market.connect(emisorA).createPool(await solar.getAddress(), E(1000));
    await solar.connect(emisorA).transfer(analistaA.address, E(2000));
    await solar.connect(analistaA).approve(await market.getAddress(), MaxUint256);
    await expect(market.connect(analistaA).createPool(await solar.getAddress(), E(1000)))
      .to.be.revertedWithCustomError(market, "TokenAlreadyRegistered")
      .withArgs(0n);
  });

  it("solo admite profundidades de 1.000 o 2.000", async function () {
    const { market, solar, emisorA } = await networkHelpers.loadFixture(deployFixture);
    await expect(market.connect(emisorA).createPool(await solar.getAddress(), E(1500))).to.be.revertedWithCustomError(
      market,
      "InvalidDepth",
    );
  });

  it("rechaza tokens fuera del modelo: suministro, decimales, comisión y mEUR", async function () {
    const { market, meur, marketAddr, emisorA } = await networkHelpers.loadFixture(deployFixture);
    const create = async (decimals: number, supply: bigint, feeBps: number) => {
      const t = await ethers.deployContract("MockERC20", [decimals, supply, feeBps], emisorA);
      await t.connect(emisorA).approve(marketAddr, MaxUint256);
      return market.connect(emisorA).createPool(await t.getAddress(), E(1000));
    };
    await expect(create(18, E(20_000), 0)).to.be.revertedWithCustomError(market, "UnsupportedToken");
    await expect(create(6, 10_000n * 10n ** 6n, 0)).to.be.revertedWithCustomError(market, "UnsupportedToken");
    await expect(create(18, E(10_000), 100)).to.be.revertedWithCustomError(market, "TransferAmountMismatch");
    await expect(market.connect(emisorA).createPool(await meur.getAddress(), E(1000))).to.be.revertedWithCustomError(
      market,
      "InvalidToken",
    );
  });

  it("v2 · sin Token Launch: se crea un mercado en plena sesión, pero no con el mercado cerrado", async function () {
    const { market, solar, wind, emisorA, emisorB, alumno1, teacher } = await networkHelpers.loadFixture(deployFixture);
    expect(await market.phase()).to.equal(Phase.Open);
    await market.connect(emisorA).createPool(await solar.getAddress(), E(1000));
    await market.connect(alumno1).buy(0, E(100), 0, FAR); // ya se opera
    await market.connect(teacher).closeMarket();
    await expect(market.connect(emisorB).createPool(await wind.getAddress(), E(1000)))
      .to.be.revertedWithCustomError(market, "WrongPhase")
      .withArgs(Phase.Open, Phase.Closed);
    await market.connect(teacher).reopenMarket();
    await expect(market.connect(emisorB).createPool(await wind.getAddress(), E(1000))).not.to.revert(ethers);
  });

  it("si falla una pata de la aportación, ninguna reserva se incorpora", async function () {
    const { market, meur, solar, emisorA } = await networkHelpers.loadFixture(deployFixture);
    await meur.connect(emisorA).approve(await market.getAddress(), 0); // falta la autorización de mEUR
    await expect(market.connect(emisorA).createPool(await solar.getAddress(), E(1000))).to.revert(ethers);
    expect(await market.poolCount()).to.equal(0n);
    expect(await solar.balanceOf(emisorA.address)).to.equal(E(10_000));
  });
});

describe("DigitalAssetStreetMarket · Swap (casos del guion)", function () {
  it("03 · comprar por 100 en 1.000/1.000 devuelve 90,9091 tokens (precio medio 1,10)", async function () {
    const { market, solar, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    const quote = await market.quoteBuy(0, E(100));
    expect(quote).to.equal(amountOut(E(100), E(1000), E(1000)));
    expect(f4(quote)).to.equal(90.9091);

    await market.connect(alumno1).buy(0, E(100), quote, FAR);
    expect(await solar.balanceOf(alumno1.address)).to.equal(quote);

    const p = await market.getPool(0);
    expect(f4(p.reserveToken)).to.equal(909.0909);
    expect(p.reserveMEUR).to.equal(E(1100));
    expect(f4(await market.spotPrice(0))).to.equal(1.21); // nuevo precio marginal
    expect(Number(formatEther((E(100) * E(1)) / quote)).toFixed(2)).to.equal("1.10"); // precio medio
  });

  it("03 · deshacer la operación completa recupera 100 salvo redondeo", async function () {
    const { market, meur, solar, marketAddr, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(alumno1).buy(0, E(100), 0, FAR);
    const tokens = await solar.balanceOf(alumno1.address);
    await solar.connect(alumno1).approve(marketAddr, MaxUint256);
    await market.connect(alumno1).sell(0, tokens, 0, FAR);
    const recovered = (await meur.balanceOf(alumno1.address)) - E(9900);
    expect(recovered).to.be.lte(E(100));
    expect(E(100) - recovered).to.be.lte(2n); // diferencia de redondeo en wei
  });

  it("mercado B 5.000/5.000: 98,0392 tokens y 7,1301 más que en A", async function () {
    const ctx = await networkHelpers.loadFixture(deployFixture);
    const a = await demoPool(ctx, "1000", "1000");
    const b = await demoPool(ctx, "5000", "5000");
    const qa = await ctx.market.quoteBuy(a.id, E(100));
    const qb = await ctx.market.quoteBuy(b.id, E(100));
    expect(f4(qb)).to.equal(98.0392);
    expect(f4(qb - qa)).to.equal(7.1301);
  });

  it("04 · dos compradores cotizan a la vez: la segunda incumple el mínimo del 1 % y se rechaza", async function () {
    const { market, meur, solar, alumno1, alumno2 } = await networkHelpers.loadFixture(openMarketsFixture);
    const quote = await market.quoteBuy(0, E(100));
    const minOut = (quote * 99n) / 100n; // tolerancia del 1 % ≈ 90 tokens

    await market.connect(alumno1).buy(0, E(100), minOut, FAR);
    const second = await market.quoteBuy(0, E(100));
    expect(f4(second)).to.equal(75.7576);

    await expect(market.connect(alumno2).buy(0, E(100), minOut, FAR))
      .to.be.revertedWithCustomError(market, "InsufficientOutput")
      .withArgs(second, minOut);
    // La cartera solo refleja el movimiento confirmado.
    expect(await meur.balanceOf(alumno2.address)).to.equal(E(10_000));
    expect(await solar.balanceOf(alumno2.address)).to.equal(0n);
  });

  it("Market Shock: vender 500 en 1.000/1.000 entrega 333,33 y deja el precio en 0,4444", async function () {
    const ctx = await networkHelpers.loadFixture(deployFixture);
    const { market, meur, teacher } = ctx;
    const shock = await demoPool(ctx, "1000", "1000");
    const deep = await demoPool(ctx, "5000", "5000");
    expect(Number(formatEther(await market.quoteSell(deep.id, E(500)))).toFixed(2)).to.equal("454.55");

    const before = await meur.balanceOf(teacher.address);
    await market.connect(teacher).sell(shock.id, E(500), 0, FAR);
    const received = (await meur.balanceOf(teacher.address)) - before;
    expect(Number(formatEther(received)).toFixed(2)).to.equal("333.33");

    const p = await market.getPool(shock.id);
    expect(p.reserveToken).to.equal(E(1500));
    expect(Number(formatEther(p.reserveMEUR)).toFixed(2)).to.equal("666.67");
    expect(f4(await market.spotPrice(shock.id))).to.equal(0.4444);
    expect(f4((received * E(1)) / E(500))).to.equal(0.6667); // precio medio de venta
  });

  it("caso en papel: comprar 100 y vender la mitad recupera 52,38 mEUR", async function () {
    const { market, meur, solar, marketAddr, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(alumno1).buy(0, E(100), 0, FAR);
    const half = (await solar.balanceOf(alumno1.address)) / 2n;
    expect(f4(half)).to.equal(45.4545);
    await solar.connect(alumno1).approve(marketAddr, MaxUint256);
    await market.connect(alumno1).sell(0, half, 0, FAR);
    const recovered = (await meur.balanceOf(alumno1.address)) - E(9900);
    expect(Number(formatEther(recovered)).toFixed(2)).to.equal("52.38");
  });

  it("pregunta inicial: vender 9.000 tokens en el pool inicial solo recupera 900 mEUR", async function () {
    const { market } = await networkHelpers.loadFixture(openMarketsFixture);
    expect(await market.quoteSell(0, E(9000))).to.equal(E(900));
  });

  it("reto: con 1.000/1.000 la compra máxima con precio medio ≤ 1,05 es 50 mEUR", async function () {
    const { market } = await networkHelpers.loadFixture(openMarketsFixture);
    const avg = async (q: bigint) => (q * E(1)) / (await market.quoteBuy(0, q));
    expect(await avg(E(50))).to.be.lte(E(1.05));
    expect(await avg(E(51))).to.be.gt(E(1.05));
  });
});

describe("DigitalAssetStreetMarket · Reglas y controles", function () {
  it("rechaza cantidades nulas, plazos vencidos y pools inexistentes", async function () {
    const { market, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await expect(market.connect(alumno1).buy(0, 0, 0, FAR)).to.be.revertedWithCustomError(market, "ZeroAmount");
    const now = BigInt(await networkHelpers.time.latest());
    await expect(market.connect(alumno1).buy(0, E(100), 0, now - 1n)).to.be.revertedWithCustomError(market, "Expired");
    await expect(market.connect(alumno1).buy(99, E(100), 0, FAR)).to.be.revertedWithCustomError(market, "UnknownPool");
  });

  it("rechaza salidas nulas (importe demasiado pequeño)", async function () {
    const { market, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    // 1 wei de mEUR → 1·1000e18 / (1000e18 + 1) = 0 tras redondear hacia abajo.
    await expect(market.connect(alumno1).buy(0, 1n, 0, FAR)).to.be.revertedWithCustomError(market, "ZeroOutput");
  });

  it("no se opera con el mercado cerrado", async function () {
    const { market, teacher, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(teacher).closeMarket();
    await expect(market.connect(alumno1).buy(0, E(100), 0, FAR))
      .to.be.revertedWithCustomError(market, "WrongPhase")
      .withArgs(Phase.Open, Phase.Closed);
  });

  it("el emisor no opera contra su propio pool y el profesor no altera pools de alumnos", async function () {
    const { market, emisorA, teacher } = await networkHelpers.loadFixture(openMarketsFixture);
    await expect(market.connect(emisorA).buy(0, E(100), 0, FAR)).to.be.revertedWithCustomError(
      market,
      "OwnPoolNotTradable",
    );
    await expect(market.connect(teacher).buy(0, E(100), 0, FAR)).to.be.revertedWithCustomError(
      market,
      "OwnPoolNotTradable",
    );
  });

  it("hitos: compra y venta en mercado ajeno, sin contar al profesor", async function () {
    const ctx = await networkHelpers.loadFixture(openMarketsFixture);
    const { market, wind, marketAddr, emisorA, analistaA, teacher } = ctx;

    expect(await market.milestones(emisorA.address)).to.deep.equal([true, false, false]);
    expect(await market.milestones(analistaA.address)).to.deep.equal([false, false, false]);

    // El analista de SOLAR compra y vende en WIND (pool 1).
    await market.connect(analistaA).buy(1, E(100), 0, FAR);
    await wind.connect(analistaA).approve(marketAddr, MaxUint256);
    await market.connect(analistaA).sell(1, await wind.balanceOf(analistaA.address), 0, FAR);
    expect(await market.milestones(analistaA.address)).to.deep.equal([false, true, true]);

    // El emisor de SOLAR también puede operar en WIND.
    await market.connect(emisorA).buy(1, E(50), 0, FAR);
    expect(await market.hasBoughtForeign(emisorA.address)).to.equal(true);

    expect(await market.milestones(teacher.address)).to.deep.equal([false, false, false]);
  });

  it("los pools de demostración admiten operaciones del profesor sin generar hitos", async function () {
    const ctx = await networkHelpers.loadFixture(deployFixture);
    const shock = await demoPool(ctx, "1000", "1000");
    await ctx.meur.connect(ctx.teacher).mint(ctx.teacher.address, E(100));
    await ctx.market.connect(ctx.teacher).buy(shock.id, E(10), 0, FAR);
    expect(await ctx.market.hasBoughtForeign(ctx.teacher.address)).to.equal(false);
    await ctx.market.connect(ctx.alumno1).buy(shock.id, E(10), 0, FAR);
    expect(await ctx.market.hasBoughtForeign(ctx.alumno1.address)).to.equal(true);
  });

  it("05 · pausar impide nuevos swaps y es reversible", async function () {
    const { market, teacher, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(teacher).setPaused(true);
    await expect(market.connect(alumno1).buy(0, E(100), 0, FAR)).to.be.revertedWithCustomError(market, "MarketPaused");
    expect(await market.quoteBuy(0, E(100))).to.be.gt(0n); // las consultas siguen disponibles
    await market.connect(teacher).setPaused(false);
    await expect(market.connect(alumno1).buy(0, E(100), 0, FAR)).not.to.revert(ethers);
  });

  it("05 · cerrar registra el bloque de corte, bloquea swaps y se mantiene tras la retirada", async function () {
    const { market, meur, solar, teacher, emisorA, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(alumno1).buy(0, E(100), 0, FAR);
    await expect(market.connect(teacher).closeMarket()).to.emit(market, "PhaseChanged");
    const cutoff = await market.cutoffBlock();
    expect(cutoff).to.equal(BigInt(await provider.request({ method: "eth_blockNumber" })));
    await expect(market.connect(alumno1).buy(0, E(100), 0, FAR)).to.be.revertedWithCustomError(market, "WrongPhase");

    // El aportante retira las reservas remanentes una sola vez, con su ganancia o pérdida.
    await market.connect(emisorA).withdrawLiquidity(0);
    expect(await meur.balanceOf(emisorA.address)).to.equal(E(9000) + E(1100));
    expect(f4(await solar.balanceOf(emisorA.address))).to.equal(f4(E(9000) + E(909.090909090909090909)));
    await expect(market.connect(emisorA).withdrawLiquidity(0)).to.be.revertedWithCustomError(
      market,
      "AlreadyWithdrawn",
    );
    await expect(market.connect(alumno1).withdrawLiquidity(1)).to.be.revertedWithCustomError(market, "NotPoolCreator");

    expect(await market.cutoffBlock()).to.equal(cutoff);
    expect((await market.milestones(emisorA.address))[0]).to.equal(true); // se conserva el hito del pool
  });

  it("v2 · reabrir: el emisor vuelve a aportar liquidez a su pool y se opera de nuevo", async function () {
    const { market, solar, teacher, emisorA, emisorB, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(alumno1).buy(0, E(100), 0, FAR);
    await market.connect(teacher).closeMarket();
    await market.connect(emisorA).withdrawLiquidity(0);
    expect(await market.closeCount()).to.equal(1n);

    // Con el mercado cerrado no se vuelve a aportar.
    await expect(market.connect(emisorA).addLiquidity(0, E(1000), E(1000)))
      .to.be.revertedWithCustomError(market, "WrongPhase")
      .withArgs(Phase.Open, Phase.Closed);

    await expect(market.connect(alumno1).reopenMarket()).to.be.revertedWithCustomError(
      market,
      "OwnableUnauthorizedAccount",
    );
    await expect(market.connect(teacher).reopenMarket())
      .to.emit(market, "PhaseChanged")
      .withArgs(Phase.Open, await provider.request({ method: "eth_blockNumber" }).then(b => BigInt(b) + 1n));

    // Pool retirado: no cotiza hasta que el emisor lo vuelva a dotar.
    await expect(market.connect(alumno1).buy(0, E(100), 0, FAR)).to.be.revertedWithCustomError(market, "PoolWithdrawn");
    // El pool de WIND (no retirado) sigue operativo con sus reservas.
    await expect(market.connect(alumno1).buy(1, E(10), 0, FAR)).not.to.revert(ethers);

    await expect(market.connect(alumno1).addLiquidity(0, E(1000), E(1000))).to.be.revertedWithCustomError(
      market,
      "NotPoolCreator",
    );
    await expect(market.connect(emisorA).addLiquidity(0, E(1000), E(500))).to.be.revertedWithCustomError(
      market,
      "InvalidDepth",
    );
    // WIND no se retiró: su emisor no puede reemplazar las reservas vivas.
    await expect(market.connect(emisorB).addLiquidity(1, E(1000), E(1000))).to.be.revertedWithCustomError(
      market,
      "NotWithdrawn",
    );
    await expect(market.connect(emisorA).addLiquidity(0, E(2000), E(2000)))
      .to.emit(market, "LiquidityAdded")
      .withArgs(0n, emisorA.address, E(2000), E(2000));
    const p = await market.getPool(0);
    expect([p.withdrawn, p.reserveToken, p.reserveMEUR, p.initialToken, p.swapCount]).to.deep.equal([
      false,
      E(2000),
      E(2000),
      E(2000),
      1n, // las estadísticas acumuladas se conservan
    ]);
    expect(await market.spotPrice(0)).to.equal(E(1));
    await expect(market.connect(emisorA).addLiquidity(0, E(1000), E(1000))).to.be.revertedWithCustomError(
      market,
      "NotWithdrawn",
    );
    await expect(market.connect(alumno1).buy(0, E(100), 0, FAR)).not.to.revert(ethers);
    expect(await solar.balanceOf(market.target)).to.be.lt(E(2000));

    // Segundo cierre: nuevo bloque de corte y nueva retirada.
    await market.connect(teacher).closeMarket();
    expect(await market.closeCount()).to.equal(2n);
    await expect(market.connect(emisorA).withdrawLiquidity(0)).to.emit(market, "LiquidityWithdrawn");
  });

  it("no se puede retirar liquidez antes del cierre", async function () {
    const { market, emisorA } = await networkHelpers.loadFixture(openMarketsFixture);
    await expect(market.connect(emisorA).withdrawLiquidity(0)).to.be.revertedWithCustomError(market, "WrongPhase");
  });

  it("solo el profesor controla las fases", async function () {
    const { market, alumno1 } = await networkHelpers.loadFixture(deployFixture);
    for (const call of [
      market.connect(alumno1).closeMarket(),
      market.connect(alumno1).reopenMarket(),
      market.connect(alumno1).setPaused(true),
    ]) {
      await expect(call).to.be.revertedWithCustomError(market, "OwnableUnauthorizedAccount");
    }
  });
});

describe("DigitalAssetStreetMarket · Datos en cadena para la dApp (sin indexador)", function () {
  it("registra las últimas operaciones con las reservas resultantes (evolución del precio)", async function () {
    const { market, solar, marketAddr, alumno1, alumno2 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(alumno1).buy(0, E(100), 0, FAR);
    await market.connect(alumno2).buy(0, E(50), 0, FAR);
    await solar.connect(alumno1).approve(marketAddr, MaxUint256);
    await market.connect(alumno1).sell(0, E(10), 0, FAR);

    expect(await market.tradeCount(0)).to.equal(3n);
    const recent = await market.getRecentTrades(0, 2);
    expect(recent.length).to.equal(2);
    expect(recent[0].trader).to.equal(alumno1.address); // la más reciente primero
    expect(recent[0].isBuy).to.equal(false);
    expect(recent[0].amountIn).to.equal(E(10));
    expect(recent[1].trader).to.equal(alumno2.address);
    const p = await market.getPool(0);
    expect(recent[0].reserveToken).to.equal(p.reserveToken);
    expect(recent[0].reserveMEUR).to.equal(p.reserveMEUR);
    expect((await market.getRecentTrades(0, 50)).length).to.equal(3);
  });

  it("acumula coste y efectivo recuperado por wallet y pool", async function () {
    const { market, solar, marketAddr, alumno1 } = await networkHelpers.loadFixture(openMarketsFixture);
    await market.connect(alumno1).buy(0, E(100), 0, FAR);
    const bought = await solar.balanceOf(alumno1.address);
    await solar.connect(alumno1).approve(marketAddr, MaxUint256);
    await market.connect(alumno1).sell(0, bought / 2n, 0, FAR);

    const [pos0, pos1] = await market.getPositions(alumno1.address);
    expect(pos0.meurSpent).to.equal(E(100));
    expect(pos0.tokensBought).to.equal(bought);
    expect(pos0.tokensSold).to.equal(bought / 2n);
    expect(Number(formatEther(pos0.meurRecovered)).toFixed(2)).to.equal("52.38");
    expect(pos1.meurSpent).to.equal(0n);
  });

  it("cuenta compradores únicos por pool sin incluir al profesor", async function () {
    const ctx = await networkHelpers.loadFixture(openMarketsFixture);
    const { market, meur, alumno1, alumno2, teacher } = ctx;
    await market.connect(alumno1).buy(0, E(10), 0, FAR);
    await market.connect(alumno1).buy(0, E(10), 0, FAR);
    await market.connect(alumno2).buy(0, E(10), 0, FAR);
    expect((await market.getPool(0)).uniqueBuyers).to.equal(2n);

    await meur.connect(teacher).mint(teacher.address, E(2000));
    await meur.connect(teacher).approve(await market.getAddress(), MaxUint256);
    const demo = await ethers.deployContract("DigitalAssetStreetToken", ["DigitalAssetStreet Demo", "DEMO"], teacher);
    await demo.connect(teacher).approve(await market.getAddress(), MaxUint256);
    await market.connect(teacher).createDemoPool(await demo.getAddress(), E(1000), E(1000));
    await market.connect(teacher).buy(2, E(10), 0, FAR);
    expect((await market.getPool(2)).uniqueBuyers).to.equal(0n);
  });

  it("mEUR lista las wallets que han reclamado", async function () {
    const { meur, emisorA, alumno2 } = await networkHelpers.loadFixture(deployFixture);
    const claimers = await meur.getClaimers();
    expect(claimers.length).to.equal(5);
    expect(claimers[0]).to.equal(emisorA.address);
    expect(claimers).to.include(alumno2.address);
    expect(await meur.claimersCount()).to.equal(5n);
  });
});

describe("Scripts de despliegue", function () {
  it("despliega mEUR, el mercado y los tres pools de demostración (A, B y Shock)", async function () {
    const env = await loadAndExecuteDeploymentsFromFiles({ provider });
    const market = await ethers.getContractAt("DigitalAssetStreetMarket", env.get("DigitalAssetStreetMarket").address);
    const pools = await market.getPools();
    expect(pools.length).to.equal(3);
    expect(pools.map(p => [formatEther(p.reserveToken), formatEther(p.reserveMEUR), p.demo])).to.deep.equal([
      ["1000.0", "1000.0", true],
      ["5000.0", "5000.0", true],
      ["1000.0", "1000.0", true],
    ]);
    expect(pools[0].token).to.equal(pools[1].token); // mismo activo, pools independientes
  });
});

describe("DigitalAssetStreetPass (pase NFT)", function () {
  const IMAGE = "https://miax.truecrimeando.com/nft/digitalassetstreet-genesis.jpg";

  /**
   * Mercados de equipo abiertos y:
   *  - emisorA (pool SOLAR) compra y vende WIND: tres hitos.
   *  - analistaA compra y vende SOLAR sin crear pool: dos hitos.
   *  - alumno1 no opera.
   */
  async function passFixture() {
    const ctx = await openMarketsFixture();
    const { market, marketAddr, wind, teacher, emisorA, analistaA } = ctx;
    const pass = await ethers.deployContract("DigitalAssetStreetPass", [
      teacher.address,
      [marketAddr],
      "MIAX14 Genesis Edition",
      "Sepolia",
      IMAGE,
    ]);

    await market.connect(emisorA).buy(1, E(100), 0, FAR);
    await wind.connect(emisorA).approve(marketAddr, MaxUint256);
    await market.connect(emisorA).sell(1, (await wind.balanceOf(emisorA.address)) / 2n, 0, FAR);

    const solar = ctx.solar;
    await market.connect(analistaA).buy(0, E(100), 0, FAR);
    await solar.connect(analistaA).approve(marketAddr, MaxUint256);
    await market.connect(analistaA).sell(0, (await solar.balanceOf(analistaA.address)) / 2n, 0, FAR);

    return { ...ctx, pass };
  }

  it("v2 · se reclama en cualquier momento, con el mercado abierto o cerrado", async function () {
    const { pass, market, teacher, emisorA, analistaA } = await networkHelpers.loadFixture(passFixture);
    const st = await pass.status(emisorA.address);
    expect([st.poolCreated, st.bought, st.sold, st.hasException, st.requested, st.tokenId, st.canClaim]).to.deep.equal([
      true,
      true,
      true,
      false,
      false,
      0n,
      true,
    ]);
    await expect(pass.connect(emisorA).claim()).to.emit(pass, "Locked").withArgs(1n); // mercado abierto
    await market.connect(teacher).closeMarket();
    await pass.connect(teacher).setExceptions([analistaA.address], true);
    await expect(pass.connect(analistaA).claim()).to.emit(pass, "Locked").withArgs(2n); // mercado cerrado
  });

  it("v2 · los hitos se suman entre el mercado del taller y el nuevo", async function () {
    const ctx = await networkHelpers.loadFixture(passFixture);
    const { pass, meur, teacher, analistaA } = ctx;
    // analistaA compró y vendió en el mercado del taller, pero no creó pool: le falta un hito.
    expect(await pass.milestones(analistaA.address)).to.deep.equal([false, true, true]);

    // Mercado nuevo (otra versión): el analista crea ahí el pool de su propio token.
    const market2 = await ethers.deployContract("DigitalAssetStreetMarket", [teacher.address, await meur.getAddress()]);
    await expect(pass.connect(analistaA).addMarket(market2.target)).to.be.revertedWithCustomError(
      pass,
      "OwnableUnauthorizedAccount",
    );
    await expect(pass.connect(teacher).addMarket(market2.target)).to.emit(pass, "MarketAdded").withArgs(market2.target);
    await expect(pass.connect(teacher).addMarket(market2.target)).to.be.revertedWithCustomError(
      pass,
      "DuplicateMarket",
    );
    expect(await pass.getMarkets()).to.deep.equal([ctx.marketAddr, market2.target]);

    const own = await ethers.deployContract("DigitalAssetStreetToken", ["Analyst Coin", "ANL"], analistaA);
    await meur.connect(analistaA).approve(market2.target, MaxUint256);
    await own.connect(analistaA).approve(market2.target, MaxUint256);
    await market2.connect(analistaA).createPool(own.target, E(1000));

    expect(await pass.milestones(analistaA.address)).to.deep.equal([true, true, true]);
    await expect(pass.connect(analistaA).claim()).to.emit(pass, "Locked");
  });

  it("v2 · solicitud de excepción: el alumno la pide y el profesor la concede o la rechaza", async function () {
    const { pass, teacher, emisorA, analistaA, alumno1 } = await networkHelpers.loadFixture(passFixture);

    // Quien ya cumple los tres hitos no necesita solicitarla.
    await expect(pass.connect(emisorA).requestException()).to.be.revertedWithCustomError(pass, "AlreadyEligible");

    await expect(pass.connect(analistaA).requestException())
      .to.emit(pass, "ExceptionRequested")
      .withArgs(analistaA.address);
    expect((await pass.status(analistaA.address)).requested).to.equal(true);
    await expect(pass.connect(analistaA).requestException()).to.be.revertedWithCustomError(pass, "AlreadyRequested");
    await expect(pass.connect(analistaA).claim()).to.be.revertedWithCustomError(pass, "NotEligible");

    // Conceder atiende la solicitud.
    await expect(pass.connect(teacher).setExceptions([analistaA.address], true))
      .to.emit(pass, "ExceptionRequestCleared")
      .withArgs(analistaA.address);
    const st = await pass.status(analistaA.address);
    expect([st.hasException, st.requested, st.canClaim]).to.deep.equal([true, false, true]);
    await expect(pass.connect(analistaA).requestException()).to.be.revertedWithCustomError(pass, "AlreadyEligible");
    await pass.connect(analistaA).claim();
    await expect(pass.connect(analistaA).requestException()).to.be.revertedWithCustomError(pass, "AlreadyClaimed");

    // Rechazar: solo el profesor; el alumno puede volver a solicitarla.
    await pass.connect(alumno1).requestException();
    await expect(pass.connect(alumno1).rejectRequests([alumno1.address])).to.be.revertedWithCustomError(
      pass,
      "OwnableUnauthorizedAccount",
    );
    await expect(pass.connect(teacher).rejectRequests([alumno1.address]))
      .to.emit(pass, "ExceptionRequestCleared")
      .withArgs(alumno1.address);
    const st1 = await pass.status(alumno1.address);
    expect([st1.hasException, st1.requested, st1.canClaim]).to.deep.equal([false, false, false]);
    await expect(pass.connect(alumno1).requestException()).to.emit(pass, "ExceptionRequested");
  });

  it("06 · una wallet sin los tres hitos no reclama; una elegible reclama una sola vez", async function () {
    const { pass, emisorA, analistaA, alumno1 } = await networkHelpers.loadFixture(passFixture);

    await expect(pass.connect(alumno1).claim())
      .to.be.revertedWithCustomError(pass, "NotEligible")
      .withArgs(false, false, false);
    await expect(pass.connect(analistaA).claim())
      .to.be.revertedWithCustomError(pass, "NotEligible")
      .withArgs(false, true, true);

    expect((await pass.status(emisorA.address)).canClaim).to.equal(true);
    await expect(pass.connect(emisorA).claim()).to.emit(pass, "Locked").withArgs(1n);
    expect(await pass.ownerOf(1n)).to.equal(emisorA.address);
    expect(await pass.passOf(emisorA.address)).to.equal(1n);
    await expect(pass.connect(emisorA).claim()).to.be.revertedWithCustomError(pass, "AlreadyClaimed").withArgs(1n);
    expect((await pass.status(emisorA.address)).canClaim).to.equal(false);
  });

  it("excepción docente: solo el profesor la concede y permite reclamar sin los hitos", async function () {
    const { pass, teacher, analistaA, alumno1 } = await networkHelpers.loadFixture(passFixture);
    await expect(pass.connect(alumno1).setExceptions([alumno1.address], true)).to.be.revertedWithCustomError(
      pass,
      "OwnableUnauthorizedAccount",
    );

    await expect(pass.connect(teacher).setExceptions([analistaA.address, teacher.address], true))
      .to.emit(pass, "ExceptionSet")
      .withArgs(analistaA.address, true);
    await pass.connect(analistaA).claim();
    await pass.connect(teacher).claim(); // el profesor no tiene hitos de compra y venta
    expect(await pass.totalMinted()).to.equal(2n);

    await pass.connect(teacher).setExceptions([alumno1.address], true);
    await pass.connect(teacher).setExceptions([alumno1.address], false);
    await expect(pass.connect(alumno1).claim()).to.be.revertedWithCustomError(pass, "NotEligible");
  });

  it("el pase es intransferible (ERC-5192)", async function () {
    const { pass, emisorA, alumno1 } = await networkHelpers.loadFixture(passFixture);
    await pass.connect(emisorA).claim();
    await expect(
      pass.connect(emisorA).transferFrom(emisorA.address, alumno1.address, 1n),
    ).to.be.revertedWithCustomError(pass, "Soulbound");
    await expect(
      pass.connect(emisorA)["safeTransferFrom(address,address,uint256)"](emisorA.address, alumno1.address, 1n),
    ).to.be.revertedWithCustomError(pass, "Soulbound");
    await expect(pass.connect(emisorA).approve(alumno1.address, 1n)).to.be.revertedWithCustomError(pass, "Soulbound");
    await expect(pass.connect(emisorA).setApprovalForAll(alumno1.address, true)).to.be.revertedWithCustomError(
      pass,
      "Soulbound",
    );
    expect(await pass.locked(1n)).to.equal(true);
    expect(await pass.supportsInterface("0xb45a3c0e")).to.equal(true); // ERC-5192
    expect(await pass.supportsInterface("0x80ac58cd")).to.equal(true); // ERC-721
  });

  it("metadatos en cadena con los atributos de la edición y sin datos personales", async function () {
    const { pass, emisorA, teacher } = await networkHelpers.loadFixture(passFixture);
    await pass.connect(emisorA).claim();
    const uri = await pass.tokenURI(1n);
    expect(uri.startsWith("data:application/json;base64,")).to.equal(true);
    const json = JSON.parse(Buffer.from(uri.split(",")[1], "base64").toString("utf8"));
    expect(json.name).to.equal("MIAX Digital Asset Street — Genesis Edition #1");
    expect(json.image).to.equal(IMAGE);
    expect(json.external_url).to.match(/^https:\/\/sepolia\.etherscan\.io\/nft\/0x[0-9a-f]{40}\/1$/);
    const attrs = Object.fromEntries(
      json.attributes.map((a: { trait_type: string; value: string }) => [a.trait_type, a.value]),
    );
    expect(attrs).to.deep.equal({
      Colección: "DigitalAssetStreet Genesis",
      Logro: "Digital Asset Builder",
      Distinción: "Genesis Participant",
      Edición: "MIAX14 Genesis Edition",
      Año: "2026",
      Red: "Sepolia",
      Identificador: "1",
    });
    expect(JSON.stringify(json).toLowerCase()).to.not.include(emisorA.address.toLowerCase());

    // ERC-7572: metadatos de la colección para OpenSea.
    const coll = JSON.parse(Buffer.from((await pass.contractURI()).split(",")[1], "base64").toString("utf8"));
    expect(coll.name).to.equal("DigitalAssetStreet Genesis");
    expect(coll.image).to.equal(IMAGE);
    expect(coll.external_link).to.equal("https://miax.truecrimeando.com");
    expect(coll.description).to.include("MIAX14 Genesis Edition");

    await expect(pass.connect(teacher).setImageURI("https://example.org/otra.jpg")).to.emit(pass, "ContractURIUpdated");
    const json2 = JSON.parse(Buffer.from((await pass.tokenURI(1n)).split(",")[1], "base64").toString("utf8"));
    expect(json2.image).to.equal("https://example.org/otra.jpg");
  });
});
