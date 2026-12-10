"use client";

import { Stat, TxLink } from "~~/components/digitalassetstreet";
import type { SwapRecord } from "~~/hooks/digitalassetstreet";
import { avgPrice, fmt, fmtPct } from "~~/utils/digitalassetstreet";

/** Recibo: compara previsión y ejecución. */
export const Receipt = ({ r }: { r: SwapRecord }) => {
  const quoted = BigInt(r.quotedOut);
  const actual = BigInt(r.actualOut);
  const amountIn = BigInt(r.amountIn);
  const outSym = r.isBuy ? r.symbol : "mEUR";
  // Deslizamiento desfavorable en cantidad = (cotizada − real) / cotizada. Negativo = mejora.
  const slippage = quoted === 0n ? 0 : (Number(quoted - actual) / Number(quoted)) * 100;
  const avg = r.isBuy ? avgPrice(amountIn, actual) : avgPrice(actual, amountIn);
  return (
    <div className="bs-tile border border-success/40 p-4">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="bs-label text-success m-0">Recibo · {r.isBuy ? "compra" : "venta"} confirmada</h3>
        <span className="num text-xs text-base-content/60">#{r.blockNumber}</span>
      </div>
      <Stat label="Entregado" value={`${fmt(amountIn)} ${r.isBuy ? "mEUR" : r.symbol}`} />
      <Stat label="Salida cotizada" value={`${fmt(quoted)} ${outSym}`} />
      <Stat label="Salida real" value={`${fmt(actual)} ${outSym}`} />
      <Stat
        label="Diferencia de ejecución"
        value={
          <span className={slippage > 0 ? "text-error" : "text-success"}>
            {slippage > 0
              ? `−${fmtPct(slippage)} (desfavorable)`
              : slippage < 0
                ? `+${fmtPct(-slippage)} (mejora)`
                : "0 %"}
          </span>
        }
      />
      <Stat label="Precio medio" value={`${fmt(avg)} mEUR / ${r.symbol}`} />
      <Stat label="Gas pagado" value={`${fmt(BigInt(r.gasCostWei), 6)} ETH`} />
      <Stat label="Bloque" value={`#${r.blockNumber}`} />
      <Stat label="Hash" value={<TxLink hash={r.hash} />} />
      <p className="text-xs text-base-content/60 mt-2 mb-0">La operación queda registrada en la ficha de cierre.</p>
    </div>
  );
};
