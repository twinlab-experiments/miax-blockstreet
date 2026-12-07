"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { NextPage } from "next";
import { parseEther } from "viem";
import { useAccount } from "wagmi";
import { AddressLink, MarketStatus, Page, PageTitle } from "~~/components/blockstreet";
import { type Pool, usePools } from "~~/hooks/blockstreet";
import { fmt, getAmountOut } from "~~/utils/blockstreet";

const HUNDRED = parseEther("100");

const Markets: NextPage = () => {
  const { address } = useAccount();
  const { pools, isLoading } = usePools();
  const [query, setQuery] = useState("");
  const [sortByDepth, setSortByDepth] = useState(false);

  const rows = useMemo(() => {
    const q = query.toLowerCase();
    const filtered = pools.filter(
      p =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.symbol.toLowerCase().includes(q) ||
        p.token.toLowerCase().includes(q) ||
        p.creator.toLowerCase().includes(q),
    );
    return sortByDepth ? [...filtered].sort((a, b) => (b.reserveMEUR > a.reserveMEUR ? 1 : -1)) : filtered;
  }, [pools, query, sortByDepth]);

  const tag = (p: Pool) =>
    address && p.creator.toLowerCase() === address.toLowerCase() && !p.demo ? (
      <span className="badge badge-secondary">Mi equipo</span>
    ) : p.demo ? (
      <span className="badge badge-info">Demostración</span>
    ) : (
      <span className="badge badge-success">Disponible</span>
    );

  return (
    <Page>
      <PageTitle
        title="BlockStreet Markets"
        subtitle="Directorio de mercados de la sesión. Precios en mEUR por unidad."
      />
      <MarketStatus />
      <div className="flex flex-wrap gap-3 mb-4">
        <input
          className="input input-bordered grow"
          placeholder="Buscar por proyecto, símbolo o dirección del equipo"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <label className="label cursor-pointer gap-2">
          <input
            type="checkbox"
            className="toggle"
            checked={sortByDepth}
            onChange={e => setSortByDepth(e.target.checked)}
          />
          <span className="label-text">Ordenar por profundidad</span>
        </label>
      </div>

      {isLoading ? (
        <span className="loading loading-spinner" />
      ) : rows.length === 0 ? (
        <p className="opacity-70">Todavía no hay mercados.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>#</th>
                <th>Proyecto</th>
                <th>Token</th>
                <th className="text-right">Precio</th>
                <th className="text-right">Reservas</th>
                <th className="text-right">Volumen</th>
                <th className="text-right">Compra de 100 mEUR</th>
                <th></th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(p => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-xs opacity-60">
                      {p.symbol} · equipo <AddressLink address={p.creator} />
                    </div>
                  </td>
                  <td>
                    <AddressLink address={p.token} />
                  </td>
                  <td className="text-right font-mono">{fmt(p.spot)}</td>
                  <td className="text-right font-mono text-xs">
                    {fmt(p.reserveToken, 2)} {p.symbol}
                    <br />
                    {fmt(p.reserveMEUR, 2)} mEUR
                  </td>
                  <td className="text-right font-mono text-xs">
                    {fmt(p.volumeMEUR, 2)} mEUR
                    <br />
                    {p.swapCount.toString()} operaciones · {p.uniqueBuyers.toString()} compradores únicos
                  </td>
                  <td className="text-right font-mono">
                    {fmt(getAmountOut(HUNDRED, p.reserveMEUR, p.reserveToken))} {p.symbol}
                  </td>
                  <td>{tag(p)}</td>
                  <td>
                    <Link className="btn btn-sm btn-primary" href={`/swap?pool=${p.id}`}>
                      Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
};

export default Markets;
