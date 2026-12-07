import { formatUnits, parseUnits } from "viem";

/** Fases del mercado, en el mismo orden que el enum `Phase` de DigitalAssetStreetMarket. */
export const PHASES = ["Token Launch", "Mercado abierto", "Mercado cerrado"] as const;
export const PHASE_HINT = [
  "Registro de tokens y creación de pools. Los intercambios aún no están habilitados.",
  "Opening Bell: los intercambios están habilitados y la liquidez está bloqueada.",
  "Closing Bell: bloque de corte registrado. Los aportantes pueden retirar sus reservas.",
] as const;

export const EDITION_LABEL = "MIAX14 · Genesis Edition";
export const DEPTHS = ["1000", "2000"] as const;
export const BUY_PRESETS = ["50", "100", "200"] as const;
export const SELL_PRESETS = [25, 50, 100] as const;
export const DEFAULT_TOLERANCE_PCT = 1;
export const DEFAULT_DEADLINE_MIN = 10;

const ONE = 10n ** 18n;

/** Producto constante sin comisión: amountIn · reserveOut / (reserveIn + amountIn), redondeo hacia abajo. */
export const getAmountOut = (amountIn: bigint, reserveIn: bigint, reserveOut: bigint) =>
  amountIn === 0n ? 0n : (amountIn * reserveOut) / (reserveIn + amountIn);

/** Precio marginal y/x (mEUR por token) escalado a 18 decimales. */
export const spotPrice = (reserveToken: bigint, reserveMEUR: bigint) =>
  reserveToken === 0n ? 0n : (reserveMEUR * ONE) / reserveToken;

/** Precio medio de una orden (mEUR por token), escalado a 18 decimales. */
export const avgPrice = (meur: bigint, tokens: bigint) => (tokens === 0n ? 0n : (meur * ONE) / tokens);

/** Impacto = precio medio / precio marginal previo − 1, en porcentaje. */
export const impactPct = (avg: bigint, spot: bigint) => (spot === 0n ? 0 : (Number(avg) / Number(spot) - 1) * 100);

/** Mínimo aceptado aplicando la tolerancia (en %). */
export const minWithTolerance = (amount: bigint, tolerancePct: number) =>
  (amount * BigInt(Math.round((100 - tolerancePct) * 100))) / 10_000n;

export const toWei = (value: string) => {
  try {
    const clean = value.replace(",", ".").trim();
    return clean ? parseUnits(clean, 18) : 0n;
  } catch {
    return 0n;
  }
};

/** Formato español con `decimals` decimales: 90,9091 · 1.100. */
export const fmt = (wei: bigint | undefined, decimals = 4) => {
  if (wei === undefined) return "—";
  const n = Number(formatUnits(wei, 18));
  return n.toLocaleString("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: decimals });
};

export const fmtPct = (n: number) =>
  `${n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;

export const shortAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
