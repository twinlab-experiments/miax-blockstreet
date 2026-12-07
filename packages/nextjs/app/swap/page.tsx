"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { NextPage } from "next";
import { formatEther, parseEventLogs } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { AddressLink, MarketStatus, Page, PageTitle, Stat, WalletGate } from "~~/components/blockstreet";
import { Receipt } from "~~/components/blockstreet/Receipt";
import {
  type Pool,
  type SwapRecord,
  useApproval,
  useMarketState,
  usePools,
  useSwapHistory,
  useTokenBalance,
} from "~~/hooks/blockstreet";
import { useDeployedContractInfo, useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import {
  BUY_PRESETS,
  DEFAULT_DEADLINE_MIN,
  DEFAULT_TOLERANCE_PCT,
  SELL_PRESETS,
  avgPrice,
  fmt,
  fmtPct,
  getAmountOut,
  impactPct,
  minWithTolerance,
  spotPrice,
  toWei,
} from "~~/utils/blockstreet";

const SwapPage: NextPage = () => (
  <Page>
    <PageTitle
      title="BlockStreet Swap"
      subtitle="Compra y venta contra mEUR. El impacto aparece ya en la cotización."
    />
    <MarketStatus />
    <Suspense fallback={<span className="loading loading-spinner" />}>
      <SwapContent />
    </Suspense>
  </Page>
);

const SwapContent = () => {
  const params = useSearchParams();
  const { pools, isLoading } = usePools();
  const id = Number(params.get("pool") ?? "0");
  // Antes de firmar se verifica que el pool pertenece al registro de la clase.
  const pool = Number.isInteger(id) ? pools[id] : undefined;

  if (isLoading) return <span className="loading loading-spinner" />;
  if (!pool)
    return (
      <div className="alert alert-warning">
        <span>
          El pool «{params.get("pool")}» no pertenece al registro de esta sesión.{" "}
          <Link className="link" href="/markets">
            Volver a Markets
          </Link>
        </span>
      </div>
    );

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-2 flex flex-col gap-6">
        <PoolCard pool={pool} />
        <RecentTrades pool={pool} />
      </div>
      <div className="lg:col-span-3">
        <WalletGate action="operar">
          <SwapForm pool={pool} />
        </WalletGate>
      </div>
    </div>
  );
};

const PoolCard = ({ pool }: { pool: Pool }) => (
  <div className="card bg-base-100 border border-base-300">
    <div className="card-body">
      <h2 className="card-title">
        {pool.name} <span className="badge">{pool.symbol}</span>
        {pool.demo && <span className="badge badge-info">Demostración</span>}
      </h2>
      <Stat label="Pool" value={`#${pool.id}`} />
      <Stat label="Token" value={<AddressLink address={pool.token} />} />
      <Stat label="Equipo (aportante)" value={<AddressLink address={pool.creator} />} />
      <Stat label="Precio marginal" value={`${fmt(pool.spot)} mEUR`} />
      <Stat
        label="Reservas iniciales"
        value={`${fmt(pool.initialToken, 2)} ${pool.symbol} · ${fmt(pool.initialMEUR, 2)} mEUR`}
      />
      <Stat
        label="Reservas actuales"
        value={`${fmt(pool.reserveToken, 2)} ${pool.symbol} · ${fmt(pool.reserveMEUR, 2)} mEUR`}
      />
      <Stat label="Volumen" value={`${fmt(pool.volumeMEUR, 2)} mEUR · ${pool.swapCount} operaciones`} />
    </div>
  </div>
);

const RecentTrades = ({ pool }: { pool: Pool }) => {
  // Operaciones registradas en el propio contrato (sin lectura de eventos ni indexador).
  const { data: trades, isLoading } = useScaffoldReadContract({
    contractName: "BlockStreetMarket",
    functionName: "getRecentTrades",
    args: [BigInt(pool.id), 10n],
  });
  const rows = trades ?? [];
  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <h2 className="card-title text-base">Últimas operaciones</h2>
        {isLoading ? (
          <span className="loading loading-spinner loading-sm" />
        ) : rows.length === 0 ? (
          <p className="opacity-60 text-sm m-0">Sin operaciones todavía.</p>
        ) : (
          <table className="table table-xs">
            <thead>
              <tr>
                <th>Tipo</th>
                <th className="text-right">mEUR</th>
                <th className="text-right">Precio tras</th>
                <th>Operador</th>
                <th>Bloque</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t, i) => (
                <tr key={`${t.blockNumber}-${i}`}>
                  <td className={t.isBuy ? "text-success" : "text-error"}>{t.isBuy ? "Compra" : "Venta"}</td>
                  <td className="text-right font-mono">{fmt(t.isBuy ? t.amountIn : t.amountOut, 2)}</td>
                  <td className="text-right font-mono">{fmt(spotPrice(t.reserveToken, t.reserveMEUR))}</td>
                  <td>
                    <AddressLink address={t.trader} />
                  </td>
                  <td className="font-mono text-xs">#{t.blockNumber.toString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

const SwapForm = ({ pool }: { pool: Pool }) => {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { isOpen, isTeacher } = useMarketState();
  const { data: meurInfo } = useDeployedContractInfo({ contractName: "MIAXEuro" });
  const { data: marketInfo } = useDeployedContractInfo({ contractName: "BlockStreetMarket" });
  const { add } = useSwapHistory();

  const [isBuy, setIsBuy] = useState(true);
  const [amountStr, setAmountStr] = useState("100");
  const [tolerance, setTolerance] = useState(DEFAULT_TOLERANCE_PCT);
  const [deadlineMin, setDeadlineMin] = useState(DEFAULT_DEADLINE_MIN);
  const [receipt, setReceipt] = useState<SwapRecord>();
  const [failed, setFailed] = useState(false);
  const [gasEstimate, setGasEstimate] = useState<bigint>();

  const inToken = isBuy ? meurInfo?.address : pool.token;
  const inSymbol = isBuy ? "mEUR" : pool.symbol;
  const outSymbol = isBuy ? pool.symbol : "mEUR";
  const amountIn = toWei(amountStr);

  const { balance: meurBalance } = useTokenBalance(meurInfo?.address);
  const { balance: tokenBalance } = useTokenBalance(pool.token);
  const inBalance = isBuy ? meurBalance : tokenBalance;

  const approval = useApproval(inToken, amountIn);
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "BlockStreetMarket" });

  // Cotización con las reservas actuales (se refrescan en cada bloque).
  const q = useMemo(() => {
    const [rIn, rOut] = isBuy ? [pool.reserveMEUR, pool.reserveToken] : [pool.reserveToken, pool.reserveMEUR];
    const out = getAmountOut(amountIn, rIn, rOut);
    const [meur, tokens] = isBuy ? [amountIn, out] : [out, amountIn];
    const avg = avgPrice(meur, tokens);
    return { out, min: minWithTolerance(out, tolerance), avg, impact: Math.abs(impactPct(avg, pool.spot)) };
  }, [isBuy, pool, amountIn, tolerance]);

  const ownPool = !pool.demo && !!address && (pool.creator.toLowerCase() === address.toLowerCase() || isTeacher);
  const insufficient = inBalance !== undefined && amountIn > inBalance;
  const blocker = !isOpen
    ? "El mercado no está abierto a intercambios."
    : ownPool
      ? isTeacher
        ? "El profesor solo opera en pools de demostración."
        : "No puedes operar contra el pool de tu propio equipo."
      : insufficient
        ? `Saldo insuficiente de ${inSymbol}.`
        : amountIn > 0n && q.out === 0n
          ? "La salida sería nula: aumenta el importe."
          : undefined;

  // Gas estimado cuando la autorización ya es suficiente.
  useEffect(() => {
    setGasEstimate(undefined);
    if (!publicClient || !marketInfo || !address || !approval.isApproved || blocker || amountIn === 0n) return;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineMin * 60);
    publicClient
      .estimateContractGas({
        address: marketInfo.address,
        abi: marketInfo.abi,
        functionName: isBuy ? "buy" : "sell",
        args: [BigInt(pool.id), amountIn, q.min, deadline],
        account: address,
      })
      .then(setGasEstimate)
      .catch(() => setGasEstimate(undefined));
  }, [publicClient, marketInfo, address, approval.isApproved, blocker, amountIn, isBuy, pool.id, q.min, deadlineMin]);

  const presets = isBuy
    ? BUY_PRESETS.map(v => ({ label: `${v} mEUR`, value: v }))
    : SELL_PRESETS.map(pct => ({
        label: `${pct} %`,
        value: tokenBalance ? formatEther((tokenBalance * BigInt(pct)) / 100n) : "0",
      }));

  const execute = async () => {
    if (!publicClient || !marketInfo) return;
    setFailed(false);
    setReceipt(undefined);
    // La cotización, el mínimo y el plazo quedan fijados en el momento de firmar.
    const quoted = q.out;
    const minOut = q.min;
    const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineMin * 60);
    try {
      const hash = await writeContractAsync({
        functionName: isBuy ? "buy" : "sell",
        args: [BigInt(pool.id), amountIn, minOut, deadline],
      });
      if (!hash) return;
      const r = await publicClient.getTransactionReceipt({ hash });
      const [log] = parseEventLogs({ abi: marketInfo.abi, logs: r.logs, eventName: "Swap" });
      const record: SwapRecord = {
        hash,
        poolId: pool.id,
        symbol: pool.symbol,
        isBuy,
        amountIn: amountIn.toString(),
        quotedOut: quoted.toString(),
        minOut: minOut.toString(),
        actualOut: (log?.args.amountOut ?? 0n).toString(),
        gasCostWei: (r.gasUsed * r.effectiveGasPrice).toString(),
        blockNumber: r.blockNumber.toString(),
        timestamp: Date.now(),
      };
      add(record);
      setReceipt(record);
    } catch {
      // Rechazo de firma o reversión: se conserva el importe y se ofrece volver a cotizar.
      setFailed(true);
    }
  };

  return (
    <div className="card bg-base-100 border border-base-300">
      <div className="card-body">
        <div role="tablist" className="tabs tabs-box mb-2">
          <button
            role="tab"
            className={`tab ${isBuy ? "tab-active" : ""}`}
            onClick={() => {
              setIsBuy(true);
              setAmountStr("100");
            }}
          >
            Comprar {pool.symbol}
          </button>
          <button
            role="tab"
            className={`tab ${!isBuy ? "tab-active" : ""}`}
            onClick={() => {
              setIsBuy(false);
              setAmountStr("");
            }}
          >
            Vender {pool.symbol}
          </button>
        </div>

        <label className="form-control">
          <span className="label-text mb-1">
            Entregas ({inSymbol}) · saldo {fmt(inBalance)} {inSymbol}
          </span>
          <input
            className="input input-bordered text-lg font-mono"
            inputMode="decimal"
            value={amountStr}
            onChange={e => setAmountStr(e.target.value)}
            placeholder="0"
          />
        </label>
        <div className="flex gap-2 flex-wrap">
          {presets.map(p => (
            <button key={p.label} className="btn btn-xs" onClick={() => setAmountStr(p.value)}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="mt-3">
          <Stat label="Salida prevista" value={`${fmt(q.out)} ${outSymbol}`} />
          <Stat label={`Mínimo aceptado (tolerancia ${tolerance} %)`} value={`${fmt(q.min)} ${outSymbol}`} />
          <Stat label="Precio medio" value={`${fmt(q.avg)} mEUR / ${pool.symbol}`} />
          <Stat label="Precio marginal actual" value={`${fmt(pool.spot)} mEUR / ${pool.symbol}`} />
          <Stat
            label="Impacto por tamaño"
            value={<span className={q.impact > 5 ? "text-error" : ""}>{fmtPct(q.impact)}</span>}
            hint="Precio medio previsto / precio marginal previo − 1"
          />
          <Stat label="Gas estimado" value={gasEstimate ? `${gasEstimate.toLocaleString("es-ES")} unidades` : "—"} />
        </div>

        <div className="flex gap-4 flex-wrap mt-2 text-sm">
          <label className="flex items-center gap-2">
            Tolerancia
            <select className="select select-sm" value={tolerance} onChange={e => setTolerance(Number(e.target.value))}>
              {[0.1, 0.5, 1, 2, 5].map(t => (
                <option key={t} value={t}>
                  {t} %
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            Caducidad
            <select
              className="select select-sm"
              value={deadlineMin}
              onChange={e => setDeadlineMin(Number(e.target.value))}
            >
              {[2, 5, 10, 20].map(m => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </label>
        </div>

        {blocker && amountIn > 0n && <div className="alert alert-warning text-sm mt-3">{blocker}</div>}

        <div className="mt-3">
          {!approval.isApproved ? (
            <button
              className="btn btn-primary w-full"
              disabled={!!blocker || amountIn === 0n || approval.isPending}
              onClick={approval.approve}
            >
              {approval.isPending ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                `Autorizar importe (${fmt(amountIn)} ${inSymbol})`
              )}
            </button>
          ) : (
            <button
              className="btn btn-primary w-full"
              disabled={!!blocker || amountIn === 0n || isMining}
              onClick={execute}
            >
              {isMining ? <span className="loading loading-spinner loading-sm" /> : "Confirmar intercambio"}
            </button>
          )}
          {approval.spender && (
            <p className="text-xs opacity-60 mt-1 mb-0">
              La autorización permite a BlockStreetMarket (<AddressLink address={approval.spender} />) mover exactamente
              este importe.
            </p>
          )}
        </div>

        {failed && (
          <div className="alert alert-error text-sm mt-3">
            <span>
              La operación no se ejecutó (firma rechazada, cotización empeorada por debajo del mínimo o plazo vencido).
              El importe se conserva.
            </span>
            <button className="btn btn-sm" onClick={() => setFailed(false)}>
              Volver a cotizar
            </button>
          </div>
        )}

        {receipt && <Receipt r={receipt} />}
      </div>
    </div>
  );
};

export default SwapPage;
