"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { NextPage } from "next";
import { erc20Abi, formatEther, parseEther } from "viem";
import { useReadContracts } from "wagmi";
import { CheckIcon, MinusIcon } from "@heroicons/react/24/outline";
import { AddressLink, MarketStatus, Page, PageTitle, Stat, WalletGate } from "~~/components/digitalassetstreet";
import { useMarketState, usePools } from "~~/hooks/digitalassetstreet";
import { useDeployedContractInfo, useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { fmt, getAmountOut, spotPrice } from "~~/utils/digitalassetstreet";

const ControlRoom: NextPage = () => (
  <Page>
    <PageTitle
      kicker="Control Room"
      title="Consola docente"
      subtitle="Consola docente: fases de la sesión, progreso y Market Shock."
    />
    <MarketStatus />
    <WalletGate action="usar la consola">
      <ControlContent />
    </WalletGate>
  </Page>
);

const ControlContent = () => {
  const { isTeacher, owner } = useMarketState();
  return (
    <div className="flex flex-col gap-6">
      {!isTeacher && (
        <div className="alert alert-info text-sm">
          Vista de solo lectura. Los controles requieren la wallet del profesor (
          {owner && <AddressLink address={owner} />}).
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <PhaseControls enabled={isTeacher} />
        <MarketShock />
      </div>
      <Progress />
    </div>
  );
};

const PhaseControls = ({ enabled }: { enabled: boolean }) => {
  const { phase, paused } = useMarketState();
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "DigitalAssetStreetMarket" });
  const busy = !enabled || isMining;
  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <h2 className="card-title">Fases</h2>
        <div className="flex flex-col gap-2">
          <button
            className="btn btn-success"
            disabled={busy || phase !== 0}
            onClick={() => writeContractAsync({ functionName: "openMarket" })}
          >
            🔔 Abrir mercado (Opening Bell)
          </button>
          <button
            className="btn btn-warning"
            disabled={busy || phase === 2}
            onClick={() => writeContractAsync({ functionName: "setPaused", args: [!paused] })}
          >
            {paused ? "▶ Reanudar" : "⏸ Pausar"}
          </button>
          <button
            className="btn btn-error"
            disabled={busy || phase !== 1}
            onClick={() => {
              if (confirm("Cerrar el mercado es definitivo para esta edición. ¿Continuar?"))
                writeContractAsync({ functionName: "closeMarket" });
            }}
          >
            🔔 Cerrar mercado (Closing Bell)
          </button>
        </div>
        <p className="text-xs text-base-content/60 mb-0">
          Abrir habilita los intercambios y bloquea la liquidez. Cerrar registra el bloque de corte. La pausa es
          reversible.
        </p>
      </div>
    </div>
  );
};

const MarketShock = () => {
  const { pools } = usePools();
  const demos = pools.filter(p => p.demo);
  const [poolId, setPoolId] = useState<number>();
  const [amount, setAmount] = useState("500");
  const pool = demos.find(p => p.id === poolId) ?? demos[demos.length - 1];
  if (!pool) return null;
  const t = parseEther(amount || "0");
  const out = getAmountOut(t, pool.reserveToken, pool.reserveMEUR);
  const after = spotPrice(pool.reserveToken + t, pool.reserveMEUR - out);
  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <h2 className="card-title">Market Shock</h2>
        <div className="flex gap-2">
          <select
            className="select select-bordered grow"
            value={pool.id}
            onChange={e => setPoolId(Number(e.target.value))}
          >
            {demos.map(p => (
              <option key={p.id} value={p.id}>
                Pool #{p.id} · {fmt(p.reserveToken, 0)}/{fmt(p.reserveMEUR, 0)}
              </option>
            ))}
          </select>
          <input className="input w-full w-28" value={amount} onChange={e => setAmount(e.target.value)} />
        </div>
        <Stat label={`Vender ${amount} ${pool.symbol} recibiría`} value={`${fmt(out, 2)} mEUR`} />
        <Stat label="Precio marginal" value={`${fmt(pool.spot)} → ${fmt(after)}`} />
        <Stat label="Precio medio de venta" value={t > 0n ? fmt((out * 10n ** 18n) / t) : "—"} />
        <Link className="btn btn-primary btn-sm mt-2" href={`/swap?pool=${pool.id}`}>
          Ejecutar en Swap (demostración)
        </Link>
      </div>
    </div>
  );
};

/** Progreso por wallet a partir de las asignaciones de mEUR y los hitos en cadena. */
const Progress = () => {
  const { owner } = useMarketState();
  const { pools } = usePools();
  const { data: market } = useDeployedContractInfo({ contractName: "DigitalAssetStreetMarket" });
  const { data: meur } = useDeployedContractInfo({ contractName: "MIAXEuro" });
  const { data: claimers } = useScaffoldReadContract({ contractName: "MIAXEuro", functionName: "getClaimers" });

  const wallets = useMemo(
    () => (claimers ?? []).filter(a => a.toLowerCase() !== owner?.toLowerCase()),
    [claimers, owner],
  );

  const { data } = useReadContracts({
    contracts: wallets.flatMap(a => [
      { address: market?.address, abi: market?.abi, functionName: "milestones", args: [a] } as const,
      { address: meur?.address, abi: erc20Abi, functionName: "balanceOf", args: [a] } as const,
    ]),
    query: { enabled: !!market && !!meur && wallets.length > 0, refetchInterval: 5000 },
  });

  const rows = wallets.map((a, i) => {
    const m = (data?.[2 * i]?.result as readonly [boolean, boolean, boolean] | undefined) ?? [false, false, false];
    const bal = data?.[2 * i + 1]?.result as bigint | undefined;
    const pool = pools.find(p => !p.demo && p.creator.toLowerCase() === a.toLowerCase());
    return { address: a, pool, poolCreated: m[0], bought: m[1], sold: m[2], meur: bal };
  });
  const complete = rows.filter(r => r.bought && r.sold).length;

  const exportCsv = () => {
    const header = "wallet,pool,token,pool_creado,compra_ajena,venta_ajena,saldo_meur";
    const lines = rows.map(r =>
      [
        r.address,
        r.pool?.id ?? "",
        r.pool?.symbol ?? "",
        r.poolCreated,
        r.bought,
        r.sold,
        r.meur !== undefined ? formatEther(r.meur) : "",
      ].join(","),
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: "miax-das-progreso.csv" }).click();
    URL.revokeObjectURL(url);
  };

  const Cell = ({ ok }: { ok: boolean }) =>
    ok ? <CheckIcon className="h-5 w-5 text-success" /> : <MinusIcon className="h-5 w-5 opacity-30" />;

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h2 className="card-title m-0">Progreso de la clase</h2>
          <div className="flex gap-2 items-center text-sm">
            <span>
              {wallets.length} participantes · {pools.filter(p => !p.demo).length} mercados · {complete} ronda completa
            </span>
            <button className="btn btn-sm" onClick={exportCsv} disabled={rows.length === 0}>
              Exportar CSV
            </button>
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="text-base-content/60 m-0">Ningún participante ha reclamado mEUR todavía.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Wallet</th>
                  <th>Mercado propio</th>
                  <th>Pool</th>
                  <th>Compra</th>
                  <th>Venta</th>
                  <th className="text-right">mEUR</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.address}>
                    <td>
                      <AddressLink address={r.address} />
                    </td>
                    <td>{r.pool ? `#${r.pool.id} ${r.pool.symbol}` : "—"}</td>
                    <td>
                      <Cell ok={r.poolCreated} />
                    </td>
                    <td>
                      <Cell ok={r.bought} />
                    </td>
                    <td>
                      <Cell ok={r.sold} />
                    </td>
                    <td className="text-right num">{fmt(r.meur, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ControlRoom;
