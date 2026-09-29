"use client";

import { useId, useMemo, useRef } from "react";

type Datum = {
  label: string;
  value: number;
  detail?: string;
};

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ChartCard({
  title,
  rows,
}: {
  title: string;
  rows: Datum[];
}) {
  const chartId = useId();
  const ref = useRef<SVGSVGElement | null>(null);
  const normalized = useMemo(() => {
    const max = Math.max(...rows.map((row) => row.value), 1);
    return rows.map((row, index) => ({
      ...row,
      x: 32 + index * 88,
      width: 48,
      height: (row.value / max) * 180,
    }));
  }, [rows]);

  async function exportPng() {
    const svg = ref.current;
    if (!svg) return;

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
    await new Promise<void>((resolve) => {
      image.onload = () => resolve();
    });
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 300;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#07111f";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `${chartId}.png`;
    link.click();
  }

  function exportCsv() {
    downloadText(
      `${chartId}.csv`,
      ["label,value,detail", ...rows.map((row) => `${JSON.stringify(row.label)},${row.value},${JSON.stringify(row.detail || "")}`)].join("\n"),
      "text/csv",
    );
  }

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
        <div>
          <div className="kicker">Chart Output</div>
          <h3 style={{ margin: "6px 0 0" }}>{title}</h3>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-secondary" onClick={exportCsv} type="button">
            Export CSV
          </button>
          <button className="btn btn-secondary" onClick={exportPng} type="button">
            Export PNG
          </button>
        </div>
      </div>
      <div className="chart-frame" style={{ marginTop: 16 }}>
        <svg ref={ref} viewBox="0 0 900 300" role="img" style={{ width: "100%", height: "auto" }}>
          <defs>
            <linearGradient id={`${chartId}-gradient`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#53d5a7" />
              <stop offset="100%" stopColor="#ffb066" />
            </linearGradient>
          </defs>
          <rect width="900" height="300" fill="#07111f" rx="18" />
          <g transform="translate(0 18)">
            {normalized.map((row) => (
              <g key={row.label}>
                <rect
                  x={row.x}
                  y={230 - row.height}
                  width={row.width}
                  height={row.height}
                  rx="12"
                  fill={`url(#${chartId}-gradient)`}
                />
                <text x={row.x + 4} y={250} fill="#98b3d4" fontSize="10">
                  {row.label.slice(0, 10)}
                </text>
                <text x={row.x + 4} y={220 - row.height} fill="#edf5ff" fontSize="12">
                  {row.value}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
}
