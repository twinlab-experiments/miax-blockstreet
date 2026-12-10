"use client";

import Link from "next/link";
import { useAccount } from "wagmi";
import { CheckCircleIcon, ClipboardDocumentIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { type Pool, useMarketState, usePools } from "~~/hooks/digitalassetstreet";
import { useCopyToClipboard, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { PHASES, PHASE_HINT, fmt, fmtPct, shortAddr, spotPrice } from "~~/utils/digitalassetstreet";

// ───────────────────────────── Maquetación ─────────────────────────────

/** Contenedor común de las páginas. */
export const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-8">{children}</div>
);

/** Título de página con antetítulo en versalitas. */
export const PageTitle = ({ kicker, title, subtitle }: { kicker?: string; title: string; subtitle?: string }) => (
  <div className="mb-6">
    {kicker && <div className="bs-label text-primary mb-2">{kicker}</div>}
    <h1 className="text-3xl sm:text-4xl font-bold m-0">{title}</h1>
    {subtitle && <p className="text-base-content/60 mt-2 mb-0 max-w-2xl">{subtitle}</p>}
  </div>
);

/** Panel con título opcional en versalitas. */
export const Panel = ({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <section className={`bs-panel ${className}`}>
    {(title || action) && (
      <div className="flex items-center justify-between gap-3 mb-4">
        {title && <h2 className="bs-label m-0">{title}</h2>}
        {action}
      </div>
    )}
    {children}
  </section>
);

/** Celda de dato: etiqueta pequeña y cifra grande. */
export const Tile = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <div className="bs-tile" title={hint}>
    <div className="text-xs text-base-content/60">{label}</div>
    <div className="num text-lg mt-1 truncate">{value}</div>
  </div>
);

/** Fila de dato: etiqueta y valor. */
export const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <div className="bs-row text-sm" title={hint}>
    <span className="text-base-content/60">{label}</span>
    <span className="num text-right">{value}</span>
  </div>
);

// ───────────────────────────── Sesión ─────────────────────────────

/** Píldora de fase para la cabecera. */
export const PhasePill = () => {
  const { phase, paused } = useMarketState();
  if (phase === undefined) return null;
  const tone = paused
    ? "text-warning border-warning/40"
    : phase === 1
      ? "text-success border-success/40"
      : phase === 2
        ? "text-base-content/60 border-base-300"
        : "text-info border-info/40";
  const label = paused ? "EN PAUSA" : PHASES[phase].toUpperCase();
  return (
    <span className={`hidden md:inline-flex items-center gap-2 num text-xs border rounded-field px-2.5 py-1.5 ${tone}`}>
      <svg width="8" height="8" aria-hidden="true" className={phase === 1 && !paused ? "animate-pulse" : ""}>
        <circle cx="4" cy="4" r="4" fill="currentColor" />
      </svg>
      {label}
    </span>
  );
};

/** Franja con la fase de la sesión y qué significa. */
export const MarketStatus = () => {
  const { phase, paused, cutoffBlock } = useMarketState();
  if (phase === undefined) return null;
  const tone = paused ? "text-warning" : phase === 1 ? "text-success" : phase === 2 ? "text-base-content" : "text-info";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm mb-6 bs-tile">
      <span className={`num font-semibold ${tone}`}>{paused ? "EN PAUSA" : PHASES[phase].toUpperCase()}</span>
      <span className="text-base-content/60">
        {paused ? "Nuevas operaciones detenidas. Las consultas siguen disponibles." : PHASE_HINT[phase]}
      </span>
      {phase === 2 && cutoffBlock ? (
        <span className="num text-base-content/60">Bloque de corte #{cutoffBlock.toString()}</span>
      ) : null}
    </div>
  );
};

/** Etiqueta corta de un pool: símbolo y, en los de demostración, su número. */
export const poolLabel = (p: Pool) => (p.demo ? `${p.symbol}·${p.id}` : p.symbol);

/** Variación del precio marginal respecto al de apertura del pool. */
export const changePct = (p: Pool) => {
  const open = spotPrice(p.initialToken, p.initialMEUR);
  return open === 0n ? 0 : (Number(p.spot) / Number(open) - 1) * 100;
};

/** Variación con signo y color (verde sube, rojo baja). */
export const Change = ({ pct }: { pct: number }) => {
  const flat = Math.abs(pct) < 0.005;
  return (
    <span className={`num ${flat ? "text-base-content/60" : pct > 0 ? "text-success" : "text-error"}`}>
      {flat ? "0,00 %" : `${pct > 0 ? "▲" : "▼"} ${fmtPct(Math.abs(pct))}`}
    </span>
  );
};

/** Cinta de cotizaciones de todos los pools de la sesión. */
export const TickerTape = () => {
  const { pools } = usePools();
  if (pools.length === 0) return null;
  return (
    <div className="border-t border-base-300 overflow-x-auto">
      <div className="flex gap-8 px-4 sm:px-6 py-2 text-xs whitespace-nowrap">
        {pools.map(p => (
          <Link key={p.id} href={`/swap?pool=${p.id}`} className="flex gap-2 items-baseline hover:opacity-80">
            <span className="num text-base-content/60">{poolLabel(p)}</span>
            {p.withdrawn ? (
              <span className="text-base-content/60">retirado</span>
            ) : (
              <>
                <span className="num">{fmt(p.spot)}</span>
                <Change pct={changePct(p)} />
              </>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
};

// ───────────────────────────── Wallet ─────────────────────────────

/** Bloquea la escritura hasta tener wallet conectada en la red del taller. */
export const WalletGate = ({ children, action = "operar" }: { children: React.ReactNode; action?: string }) => {
  const { address, chainId } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  if (!address) {
    return (
      <div className="bs-panel flex flex-wrap items-center justify-between gap-4">
        <span>Conecta tu wallet para {action}.</span>
        <RainbowKitCustomConnectButton />
      </div>
    );
  }
  if (chainId !== targetNetwork.id) {
    return (
      <div role="alert" className="alert alert-warning">
        <ExclamationTriangleIcon className="h-6 w-6" />
        <span>
          Red incorrecta. Cambia a <b>{targetNetwork.name}</b> desde el botón de la wallet para {action}.
        </span>
      </div>
    );
  }
  return <>{children}</>;
};

/** Enlace a la transacción en el explorador (o al explorador local en Hardhat). */
export const TxLink = ({ hash }: { hash: string }) => {
  const { targetNetwork } = useTargetNetwork();
  const url = targetNetwork.blockExplorers?.default?.url;
  if (!url)
    return (
      <span className="num" title={hash}>
        {shortAddr(hash)}
      </span>
    );
  return (
    <Link href={`${url}/tx/${hash}`} target="_blank" className="link link-primary num">
      {shortAddr(hash)}
    </Link>
  );
};

/** Enlace a una dirección en el explorador. */
export const AddressLink = ({ address }: { address: string }) => {
  const { targetNetwork } = useTargetNetwork();
  const url = targetNetwork.blockExplorers?.default?.url;
  if (!url)
    return (
      <span className="num" title={address}>
        {shortAddr(address)}
      </span>
    );
  return (
    <Link href={`${url}/address/${address}`} target="_blank" className="link link-primary num" title={address}>
      {shortAddr(address)}
    </Link>
  );
};

/** Paso de autorización: muestra qué contrato se autoriza, por cuánto, y su estado. */
export const ApproveStep = ({
  index,
  symbol,
  amount,
  spender,
  done,
  pending,
  disabled,
  onApprove,
}: {
  index: number;
  symbol: string;
  amount: bigint;
  spender?: string;
  done: boolean;
  pending: boolean;
  disabled?: boolean;
  onApprove: () => void;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 bs-tile">
    <div className="flex items-center gap-3">
      <span className="num text-xs w-6 h-6 rounded-full border border-base-300 flex items-center justify-center">
        {index}
      </span>
      <div>
        <div className="font-medium">
          Autorizar <span className="num">{fmt(amount)}</span> {symbol}
        </div>
        <div className="text-xs text-base-content/60">
          Destinatario: contrato del mercado {spender && <AddressLink address={spender} />}
        </div>
      </div>
    </div>
    {done ? (
      <span className="flex items-center gap-1 text-success text-sm font-medium">
        <CheckCircleIcon className="h-5 w-5" /> Autorizado
      </span>
    ) : (
      <button className="btn btn-sm btn-primary" onClick={onApprove} disabled={pending || disabled}>
        {pending ? <span className="loading loading-spinner loading-xs" /> : "Autorizar importe"}
      </button>
    )}
  </div>
);

/** Botón que copia un texto al portapapeles y confirma durante un instante. */
export const CopyButton = ({
  text,
  label,
  className = "btn btn-xs btn-outline",
}: {
  text: string;
  label: string;
  className?: string;
}) => {
  const { copyToClipboard, isCopiedToClipboard } = useCopyToClipboard();
  return (
    <button type="button" className={className} onClick={() => copyToClipboard(text)} disabled={!text}>
      {isCopiedToClipboard ? (
        <>
          <CheckCircleIcon className="h-4 w-4" /> Copiado
        </>
      ) : (
        <>
          <ClipboardDocumentIcon className="h-4 w-4" /> {label}
        </>
      )}
    </button>
  );
};
