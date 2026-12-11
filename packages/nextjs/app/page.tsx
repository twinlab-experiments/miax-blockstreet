"use client";

import Link from "next/link";
import type { NextPage } from "next";
import { useAccount, useBalance } from "wagmi";
import { ArrowRightIcon, CheckCircleIcon } from "@heroicons/react/24/outline";
import {
  AddressLink,
  CopyButton,
  MarketStatus,
  Page,
  Panel,
  Stat,
  Tile,
  WalletGate,
} from "~~/components/digitalassetstreet";
import { PassPanel } from "~~/components/digitalassetstreet/Pass";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useMarketState } from "~~/hooks/digitalassetstreet";
import { useScaffoldReadContract, useScaffoldWriteContract, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { fmt } from "~~/utils/digitalassetstreet";

const STEPS = [
  { n: "01", title: "Build it", text: "Cada pareja despliega su ERC-20 en Remix.", href: "/factory" },
  { n: "02", title: "Mint it", text: "Registra el token y abre su mercado contra mEUR.", href: "/factory" },
  { n: "03", title: "Trade it", text: "Compra y vende en los mercados de tus compañeros.", href: "/markets" },
] as const;

const Home: NextPage = () => {
  const { address } = useAccount();

  return (
    <div className="flex flex-col grow">
      <section className="border-b border-base-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-14 sm:py-20">
          <div className="bs-label text-primary">MIAX14 · Genesis Edition · TwinLab</div>
          <h1 className="text-5xl sm:text-7xl font-bold mt-4 mb-0 tracking-tight">MIAX Digital Asset Street</h1>
          <p className="text-xl sm:text-2xl text-base-content/80 mt-4 mb-0">Where Blockchain Meets Wall Street</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link href="/markets" className="btn btn-primary btn-lg font-display tracking-wide">
              EXPLORAR MERCADOS
            </Link>
            {!address && <RainbowKitCustomConnectButton />}
          </div>
          <div className="grid gap-3 sm:grid-cols-3 mt-12">
            {STEPS.map(s => (
              <Link key={s.n} href={s.href} className="bs-tile border border-base-300 hover:border-primary group">
                <div className="flex items-baseline justify-between">
                  <span className="num text-xs text-primary">{s.n}</span>
                  <ArrowRightIcon className="h-4 w-4 text-base-content/40 group-hover:text-primary" />
                </div>
                <div className="font-display font-bold text-lg mt-2">{s.title}.</div>
                <div className="text-sm text-base-content/60 mt-1">{s.text}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <Page>
        <MarketStatus />
        {address ? (
          <WalletGate action="participar">
            <Dashboard />
          </WalletGate>
        ) : (
          <p className="text-base-content/60 m-0">
            Puedes consultar los mercados sin conectar la wallet. Para participar, conéctala con la red del taller.
          </p>
        )}
      </Page>
    </div>
  );
};

const Dashboard = () => {
  const { address } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  const { phase } = useMarketState();
  const { data: eth } = useBalance({ address, query: { refetchInterval: 6000 } });
  const { data: meur } = useScaffoldReadContract({
    contractName: "MIAXEuro",
    functionName: "balanceOf",
    args: [address],
  });
  const { data: claimed } = useScaffoldReadContract({
    contractName: "MIAXEuro",
    functionName: "hasClaimed",
    args: [address],
  });
  const { data: milestones } = useScaffoldReadContract({
    contractName: "DigitalAssetStreetMarket",
    functionName: "milestones",
    args: [address],
  });
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "MIAXEuro" });

  const [poolCreated, bought, sold] = milestones ?? [false, false, false];

  const next = !claimed
    ? { text: "Reclama tus 10.000 mEUR para empezar.", href: undefined }
    : phase === 0 && !poolCreated
      ? { text: "Emisor: registra el token de tu equipo y crea su mercado.", href: "/factory" }
      : phase === 0
        ? { text: "Mercado creado. Espera a que el profesor abra la sesión.", href: "/markets" }
        : phase === 1 && !bought
          ? { text: "Compra por 100 mEUR en un mercado ajeno.", href: "/markets" }
          : phase === 1 && !sold
            ? { text: "Vende la mitad de lo recibido en el mismo mercado.", href: "/portfolio" }
            : phase === 1
              ? { text: "Ronda completada. Compara tu venta real con una venta total simulada.", href: "/portfolio" }
              : {
                  text: "Mercado cerrado. Reclama tu pase NFT y compara tu resultado en la ficha de cierre.",
                  href: "/cierre",
                };

  const done = [poolCreated, bought, sold, phase === 2].filter(Boolean).length;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Panel title="Tu cuenta">
        <div className="grid grid-cols-2 gap-3">
          <Tile label="MIAX Euro" value={`${fmt(meur, 2)}`} />
          <Tile label="ETH de prueba (gas)" value={eth ? fmt(eth.value) : "—"} />
        </div>
        <div className="mt-4">
          <Stat
            label="Wallet"
            value={
              address && (
                <span className="inline-flex items-center gap-2">
                  <AddressLink address={address} />
                  <CopyButton text={address} label="Copiar dirección" />
                </span>
              )
            }
          />
          <Stat label="Red" value={targetNetwork.name} />
        </div>
        {eth && eth.value === 0n && (
          <div role="alert" className="alert alert-warning alert-soft text-sm mt-3">
            Necesitas ETH de prueba para pagar el gas. Copia tu dirección y pégala en el chat para pedírselo al
            profesor.
          </div>
        )}
        {claimed === false && (
          <button
            className="btn btn-primary btn-lg w-full mt-4 font-display tracking-wide"
            disabled={isMining}
            onClick={() => writeContractAsync({ functionName: "claim" })}
          >
            {isMining ? <span className="loading loading-spinner loading-sm" /> : "RECLAMAR 10.000 mEUR"}
          </button>
        )}
        <p className="text-xs text-base-content/60 mt-3 mb-0">
          mEUR paga los activos; el ETH de prueba paga las transacciones. Todos los saldos son ficticios.
        </p>
      </Panel>

      <Panel title="Passport" action={<span className="num text-sm text-primary">{done}/4</span>}>
        <ol className="m-0 p-0 list-none">
          <Milestone
            done={poolCreated}
            label="Mercado del equipo abierto"
            hint="Solo se marca en la wallet del emisor que crea el pool. Si eres analista, lo verás en la suya."
          />
          <Milestone done={bought} label="Compra en un mercado ajeno" />
          <Milestone done={sold} label="Venta en un mercado ajeno" />
          <Milestone
            done={phase === 2}
            label="Closing Bell: ficha de cierre"
            hint="Se completa al cerrar el mercado. La ficha con el resultado de todos está en Cierre."
            href={phase === 2 ? "/cierre" : undefined}
          />
        </ol>
        <div className="bs-tile mt-4 flex items-center justify-between gap-3">
          <div>
            <div className="bs-label">Siguiente acción</div>
            <div className="text-sm mt-1">{next.text}</div>
          </div>
          {next.href && (
            <Link href={next.href} className="btn btn-sm btn-primary btn-outline shrink-0">
              Ir
            </Link>
          )}
        </div>
      </Panel>

      <div className="md:col-span-2">
        <PassPanel />
      </div>
    </div>
  );
};

const Milestone = ({ done, label, hint, href }: { done: boolean; label: string; hint?: string; href?: string }) => (
  <li className="flex items-start gap-3 py-2 border-b border-base-300 last:border-b-0">
    {done ? (
      <CheckCircleIcon className="h-5 w-5 text-success shrink-0" aria-label="Completado" />
    ) : (
      <span className="h-5 w-5 shrink-0 rounded-full border border-base-300" aria-label="Pendiente" />
    )}
    <div>
      <div className={done ? "" : "text-base-content/60"}>
        {href ? (
          <Link href={href} className="link link-primary">
            {label}
          </Link>
        ) : (
          label
        )}
      </div>
      {hint && <div className="text-xs text-base-content/60">{hint}</div>}
    </div>
  </li>
);

export default Home;
