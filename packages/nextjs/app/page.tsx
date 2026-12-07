"use client";

import Link from "next/link";
import type { NextPage } from "next";
import { useAccount, useBalance } from "wagmi";
import { CheckCircleIcon, ClockIcon } from "@heroicons/react/24/outline";
import { AddressLink, MarketStatus, Page, Stat, WalletGate } from "~~/components/blockstreet";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useMarketState } from "~~/hooks/blockstreet";
import { useScaffoldReadContract, useScaffoldWriteContract, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { EDITION_LABEL, fmt } from "~~/utils/blockstreet";

const Home: NextPage = () => {
  const { address } = useAccount();

  return (
    <div className="flex flex-col grow">
      <section className="bg-neutral text-neutral-content px-4 py-14 text-center">
        <p className="uppercase tracking-widest text-xs opacity-70 m-0">{EDITION_LABEL} · TwinLab</p>
        <h1 className="text-5xl font-bold my-3">MIAX BlockStreet</h1>
        <p className="text-xl m-0">Where Blockchain Meets Wall Street</p>
        <p className="text-lg opacity-80 mt-1">Build it. Mint it. Trade it.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-6">
          <Link href="/markets" className="btn btn-primary">
            Explorar mercados
          </Link>
          {!address && <RainbowKitCustomConnectButton />}
        </div>
      </section>

      <Page>
        <MarketStatus />
        {address ? (
          <WalletGate action="participar">
            <Dashboard />
          </WalletGate>
        ) : (
          <p className="opacity-70">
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
    contractName: "BlockStreetMarket",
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
              : { text: "Mercado cerrado. Analiza tu cartera y envía tu ficha.", href: "/portfolio" };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <h2 className="card-title">Tu cuenta</h2>
          <Stat label="Wallet" value={address && <AddressLink address={address} />} />
          <Stat label="Red" value={targetNetwork.name} />
          <Stat label="ETH de prueba (gas)" value={eth ? fmt(eth.value) : "—"} />
          <Stat label="MIAX Euro" value={`${fmt(meur, 2)} mEUR`} />
          {eth && eth.value === 0n && (
            <div className="alert alert-warning text-sm mt-2">
              Necesitas ETH de prueba para pagar el gas. Pídelo al profesor.
            </div>
          )}
          {claimed === false && (
            <button
              className="btn btn-primary mt-3"
              disabled={isMining}
              onClick={() => writeContractAsync({ functionName: "claim" })}
            >
              {isMining ? <span className="loading loading-spinner loading-sm" /> : "Reclamar 10.000 mEUR"}
            </button>
          )}
          <p className="text-xs opacity-60 mt-2 mb-0">
            mEUR paga los activos; el ETH de prueba paga las transacciones. Todos los saldos son ficticios.
          </p>
        </div>
      </div>

      <div className="card bg-base-100 border border-base-300">
        <div className="card-body">
          <h2 className="card-title">BlockStreet Passport</h2>
          <Milestone done={poolCreated} label="Mercado del equipo abierto" hint="Lo registra el emisor del equipo." />
          <Milestone done={bought} label="Compra en un mercado ajeno" />
          <Milestone done={sold} label="Venta en un mercado ajeno" />
          <Milestone done={false} label="Ficha enviada" hint="En esta versión, la ficha se entrega por el chat." />
          <div className="alert mt-3 text-sm">
            <span>
              <b>Siguiente acción:</b> {next.text}{" "}
              {next.href && (
                <Link href={next.href} className="link">
                  Ir
                </Link>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const Milestone = ({ done, label, hint }: { done: boolean; label: string; hint?: string }) => (
  <div className="flex items-start gap-2 py-1">
    {done ? (
      <CheckCircleIcon className="h-5 w-5 text-success shrink-0" />
    ) : (
      <ClockIcon className="h-5 w-5 opacity-40 shrink-0" />
    )}
    <div>
      <div className={done ? "font-semibold" : ""}>{label}</div>
      {hint && <div className="text-xs opacity-60">{hint}</div>}
    </div>
  </div>
);

export default Home;
