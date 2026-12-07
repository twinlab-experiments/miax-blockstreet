"use client";

import { Stat, TxLink } from "~~/components/blockstreet";
import type { SwapRecord } from "~~/hooks/blockstreet";
import { avgPrice, fmt, fmtPct } from "~~/utils/blockstreet";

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
    <div className="mt-4 p-4 bg-base-200">
      <h3 className="font-bold m-0 mb-2">Recibo · {r.isBuy ? "Compra" : "Venta"} confirmada</h3>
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
      <p className="text-xs opacity-60 mt-2 mb-0">Guarda el hash para tu ficha de entrega.</p>
    </div>
  );
};
