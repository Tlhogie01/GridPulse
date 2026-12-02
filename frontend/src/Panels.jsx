import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AreaChart,
  Area,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
} from "recharts";
export function Trend({ data, loading = false }) {
  if (!data.some((d) => d.loading != null))
    return <p>No readings recorded in this period.</p>;
  return (
    <>
      <small>
        Mean of each reporting transformer’s last reading per interval. Labels
        show interval end times. Gaps indicate no readings.
      </small>
      <div className="chart">
        <ResponsiveContainer>
          <ComposedChart
            data={data}
            margin={{ left: -14, right: 12, top: 12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#169b91" stopOpacity=".25" />
                <stop offset="1" stopColor="#169b91" stopOpacity="0" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#e7edef" />
            <XAxis
              dataKey="label"
              minTickGap={35}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              unit={loading ? "%" : ""}
            />
            <Tooltip />
            <Area
              dot={{ r: 3 }}
              isAnimationActive={false}
              name={loading ? "Loading (%)" : "Actual (kW)"}
              type="monotone"
              dataKey={loading ? "loading" : "actual"}
              stroke="#098e84"
              fill="url(#fill)"
              strokeWidth={3}
            />
            {!loading && (
              <Line
                name="Forecast (kW)"
                type="monotone"
                dataKey="forecast"
                stroke="#6679ba"
                strokeDasharray="5 5"
                dot={false}
                strokeWidth={2}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
export function AssetMap({ assets }) {
  const ref = useRef(null);
  useEffect(() => {
    const map = L.map(ref.current).setView([-29, 25], 5);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const points = [];
    assets
      .filter((a) => Number.isFinite(a.lat) && Number.isFinite(a.lon))
      .forEach((a) => {
        const p = [a.lat, a.lon];
        points.push(p);
        const text = document.createElement("span");
        text.textContent =
          a.id +
          " · " +
          a.name +
          " · " +
          a.status +
          " · " +
          (a.load ?? "Unknown") +
          (a.load != null ? "% loading" : "");
        L.circleMarker(p, {
          radius: 9,
          color: a.load >= 90 ? "#cd593b" : "#087f78",
          fillOpacity: 0.85,
        })
          .bindPopup(text)
          .addTo(map);
      });
    if (points.length)
      map.fitBounds(points, { padding: [30, 30], maxZoom: 14 });
    return () => map.remove();
  }, [assets]);
  return (
    <div ref={ref} className="map" aria-label="Map of transformer sites" />
  );
}
export function Table({ headers, rows }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No records match these filters.</p>}
    </div>
  );
}
export function csv(rows) {
  const val = (v) => {
    let s = String(v ?? "");
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(val).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "gridpulse-assets-readings.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
