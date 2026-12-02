
export const seed = [
  ["TR-001", "Dobsonville A", "Dobsonville", -26.218, 27.87, 93, 500, 81],
  ["TR-002", "Dobsonville B", "Dobsonville", -26.224, 27.879, 75, 400, 69],
  ["TR-003", "Orlando East A", "Orlando", -26.238, 27.921, 67, 630, 63],
  ["TR-004", "Zola A", "Zola", -26.245, 27.834, 83, 315, 88],
  ["TR-005", "Orlando West B", "Orlando", -26.233, 27.905, 59, 500, 61],
].map(([id, name, zone, lat, lon, load, capacity, temp]) => ({
  id,
  name,
  zone,
  lat,
  lon,
  load,
  capacity,
  temp,
  type: "Transformer",
  status: "Active",
}));
export const alerts = [
  {
    id: "AL-101",
    asset: "TR-001",
    title: "Loading above warning threshold",
    severity: "High",
    status: "Open",
    assignee: "",
  },
  {
    id: "AL-102",
    asset: "TR-004",
    title: "Oil temperature above screening threshold",
    severity: "Medium",
    status: "Open",
    assignee: "",
  },
];
export const tasks = [
  {
    id: "MT-101",
    asset: "TR-001",
    title: "Inspect transformer cooling",
    status: "Assigned",
    assignee: "Team A",
    findings: "",
  },
];
export function series(assets, days) {
  const count = days === 1 ? 24 : days;
  const end = new Date("2026-11-30T23:00:00Z").getTime();
  const monitored = assets.filter((a) => a.load != null);
  return Array.from({ length: count }, (_, i) => {
    const t = new Date(
      end - (count - 1 - i) * (days === 1 ? 3600000 : 86400000),
    );
    const shape = 0.83 + 0.12 * Math.sin(i * 0.65) + 0.05 * Math.cos(i * 1.7);
    const demand =
      monitored.reduce(
        (sum, a) => sum + ((a.capacity * a.load) / 100) * 0.9,
        0,
      ) * shape;
    return {
      label:
        days === 1
          ? t.toISOString().slice(11, 16)
          : t.toISOString().slice(5, 10),
      actual: monitored.length ? Math.round(demand) : null,
      forecast: monitored.length
        ? Math.round(demand * (1.04 + 0.03 * Math.sin(i)))
        : null,
      loading: monitored.length
        ? Math.round(
            (monitored.reduce((s, a) => s + a.load, 0) * shape) /
              monitored.length,
          )
        : null,
    };
  });
}

