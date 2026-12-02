import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  LayoutDashboard,
  Boxes,
  ChartNoAxesCombined,
  MapPin,
  Bell,
  Wrench,
  FileText,
  Shield,
  LogIn,
  Radio,
  Menu,
  X,

  ChevronRight,
  Layers,
  TriangleAlert,
  Gauge,
  CalendarDays,
} from "lucide-react";
import { useOperations, series, Legacy } from "./Operations";
import { api, json } from "./auth";
import { Trend, AssetMap, Table, csv } from "./Panels";
import { Community } from "./Community";
import { AccountAdmin } from "./AccountAdmin";
import { Gateways } from "./Gateways";
import { AuthGate } from "./AuthGate";
import logo from "./assets/gridpulse-logo.png"; import "./style.css";
import { PhotoBackdrop } from "./PhotoBackdrop";
const nav = [
  ["Dashboard", LayoutDashboard],
  ["Resident portal", Radio],
  ["Fault reports", FileText],
  ["Transformers", Boxes],
  ["Monitoring", Activity],
  ["Predictions", ChartNoAxesCombined],
  ["Network map", MapPin],
  ["Alerts", Bell],
  ["Maintenance", Wrench],
  ["Reports", FileText],
  ["Administration", Shield],
  ["Login", LogIn],
];
const titles = {
  Dashboard: "Transformer overview",
  "Resident portal": "Report and track a fault",
  "Fault reports": "Resident fault investigations",
  Transformers: "Transformer register",
  Monitoring: "Electrical monitoring",
  Predictions: "Predictive analytics",
  "Network map": "Network map",
  Alerts: "Alert management",
  Maintenance: "Maintenance tasks",
  Reports: "Operational reports",
  Administration: "User administration",
  Login: "Workspace login",
};
const goto = (p) => {
  location.hash = encodeURIComponent(p);
};
function current(allowed) {
  try {
    return (
      allowed.find(
        ([p]) => p === decodeURIComponent(location.hash.slice(1)),
      )?.[0] || allowed[0][0]
    );
  } catch {
    return allowed[0][0];
  }
}
function App({ user, logout }) {
  const allowed = nav.filter(([p]) =>
    user.role === "superuser"
      ? !["Login", "Resident portal"].includes(p)
      : user.role === "consumer"
        ? p === "Resident portal"
        : !["Login", "Administration", "Resident portal"].includes(p),
  );
  const [page, setPage] = useState(() => current(allowed)),
    [menu, setMenu] = useState(false),
    [zone, setZone] = useState("All zones"),
    [days, setDays] = useState(7),
    [q, search] = useState(""),
    [filter, setFilter] = useState("All"),
    [form, edit] = useState(null),
    [error, err] = useState(""),
    [health, setHealth] = useState("Checking API");
  const { assets, alerts, tasks, history, refresh, notice, ready } =
    useOperations(user.role !== "consumer");
  const [saving, busy] = useState(false);
  const opener = React.useRef(null);
  const closer = React.useRef(null);
  useEffect(() => {
    if (!menu) return;
    const compact = matchMedia("(max-width: 950px)");
    const close = () => setMenu(false);
    const escape = e => { if (e.key === "Escape") close(); };
    closer.current.focus();
    compact.addEventListener("change", close);
    window.addEventListener("keydown", escape);
    if (!compact.matches) close();
    return () => {
      compact.removeEventListener("change", close);
      window.removeEventListener("keydown", escape);
      if (compact.matches) opener.current?.focus();
      else document.querySelector("#workspace-nav [aria-current]")?.focus();
    };
  }, [menu]);
  useEffect(() => {
    const change = () => {
      setPage(current(allowed));
      setMenu(false);
      edit(null);
      search("");
      setFilter("All");
      err("");
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  const zones = [...new Set(assets.map((a) => a.zone))].sort();
  const scoped = assets.filter((a) => zone === "All zones" || a.zone === zone),
    list = scoped.filter(
      (a) =>
        (a.id + " " + a.name).toLowerCase().includes(q.toLowerCase()) &&
        (filter === "All" || filter === a.type),
    ),
    ids = new Set(scoped.map((a) => a.id)),
    alarms = alerts.filter((a) => ids.has(a.asset)),
    jobs = tasks.filter((a) => ids.has(a.asset)),
    open = alarms.filter((a) => a.status !== "Resolved"),
    ranked = scoped
      .filter((a) => a.load != null)
      .sort((a, b) => b.load - a.load),
    trend = series(history, ids, days);
  const metrics = [
    [
      "Transformers",
      scoped.filter((a) => a.type === "Transformer").length,
      Layers,
      "Registered assets",
    ],
    ["Active alerts", open.length, Bell, "Awaiting resolution"],
    [
      "Inspection flags",
      scoped.filter((a) => a.temp >= 85 || a.load >= 90).length,
      TriangleAlert,
      "Load ≥90% or oil ≥85 °C",
    ],
    [
      "Maintenance",
      jobs.filter((t) => t.status !== "Completed").length,
      Wrench,
      "Open tasks",
    ],
  ];
  const btn = (label, fn) => <button onClick={fn}>{label}</button>;
  const select = (label, value, choices, onChange) => (
    <label>
      {label}{" "}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {choices.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  const hdr = (title, action) => (
    <div className="panelhead">
      <h2>{title}</h2>
      {action}
    </div>
  );
  const openForm = (f) => {
    edit({ ...f });
    err("");
  };
  async function submit(e) {
    e.preventDefault();
    let f = { ...form };
    if (f.kind === "asset") {
      f.zone = f.zone.trim();
      if (!f.zone || f.zone.toLowerCase() === "all zones")
        return err("Enter a distribution zone.");
      f.zone =
        zones.find((z) => z.toLowerCase() === f.zone.toLowerCase()) || f.zone;
      const existing = f.editing;
      const id = f.id.trim(),
        name = f.name.trim();
      if (
        !id ||
        !name ||
        (!existing &&
          assets.some((a) => a.id.toLowerCase() === id.toLowerCase()))
      )
        return err("Enter a name and a unique asset ID.");
      const record = {
        id,
        name,
        type: f.type,
        zone: f.zone,
        status: f.status,
        capacity: f.capacity === "" ? null : Number(f.capacity),
        lat: f.lat === "" ? null : Number(f.lat),
        lon: f.lon === "" ? null : Number(f.lon),
        load: f.load ?? null,
        temp: f.temp ?? null,
      };
      if ((record.lat === null) !== (record.lon === null))
        return err("Provide both coordinates or leave both blank.");
      f = { ...record, kind: f.kind, version: f.version };
    } else if (f.kind === "reading") {
      const at = new Date(f.observed);
      if (!Number.isFinite(+at) || at > Date.now())
        return err("Choose a valid observation time in the past or present.");
      f = { ...f, observed: at.toISOString() };
    }
    if (saving) return;
    busy(true);
    try {
      await api("operations/" + f.kind, json("POST", f));
      edit((current) => (current === form ? null : current));
      if (f.kind === "asset" && zone !== "All zones") setZone(f.zone);
      await refresh();
    } catch (ex) {
      err(
        ex.status === 409
          ? "Check for a duplicate ID or reading time. If another person updated this record, reopen it to see their changes."
          : ex.message,
      );
      refresh();
    } finally {
      busy(false);
    }
  }
  const assetEdit = (a) =>
    openForm({
      id: "",
      name: "",
      type: "Transformer",
      zone: zone === "All zones" ? "" : zone,
      status: "Active",
      ...a,
      capacity: a?.capacity ?? "",
      lat: a?.lat ?? "",
      lon: a?.lon ?? "",
      kind: "asset",
      editing: !!a,
    });
  const input = (k, label, opts = {}) => (
    <label>
      {label}
      <input
        value={form[k] ?? ""}
        onChange={(e) => edit({ ...form, [k]: e.target.value })}
        {...opts}
      />
    </label>
  );
  const field = (k, label, choices) =>
    select(label, form[k], choices, (v) => edit({ ...form, [k]: v }));
  useEffect(() => {
    if (!form) return;
    const dialog = document.querySelector("dialog");
    if (dialog && !dialog.open) dialog.showModal();
  }, [!!form]);
  const assetRows = list.map((a) => [
    a.id,
    a.name,
    a.type,
    a.zone,
    a.status,
    a.load == null ? "No reading" : a.load + "%",
    btn("Details / edit", () => assetEdit(a)),
  ]);
  return (
    <div className="shell">
      {menu && <div className="nav-shade" aria-hidden="true" onClick={() => setMenu(false)} />}
      <aside id="workspace-nav" className={menu ? "show" : ""}
        role={menu ? "dialog" : undefined} aria-modal={menu || undefined}
        aria-label="Workspace navigation">
        <div className="brand">
          <b>
            <img src={logo} alt="" />
          </b>
          GridPulse
          <button ref={closer} className="mobile" aria-label="Close navigation"
            onClick={() => setMenu(false)}><X /></button>
        </div>
        <div className="navlabel">OPERATIONS</div>
        <nav>
          {allowed.map(([p, I]) => (
            <a
              key={p}
              onClick={() => setMenu(false)}
              href={"#" + encodeURIComponent(p)}
              aria-current={page === p ? "page" : undefined}
            >
              <I size={18} />
              {p}
            </a>
          ))}
        </nav>
        <div className="sidefoot">
          <Radio size={18} />
          <span>
            {user.name}
            <br />
            <small>{user.role}</small>
          </span>
        </div>
        {(
          <button className="sidebar-logout" onClick={logout}>
            Sign out
          </button>
        )}
      </aside>
      <main inert={menu}>
        <header>
          <button
            className="mobile"
            ref={opener}
            aria-controls="workspace-nav"
            aria-expanded={menu}
            aria-label="Toggle navigation"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>
          <span>
            Workspace <ChevronRight size={13} /> {page}
          </span>
        </header>
        <article>
          {notice && <p role="status">{notice}</p>}
          {(ready ||
            user.role === "consumer" ||
            ["Administration", "Fault reports"].includes(page)) && (
            <>
              {page === "Maintenance" && (
                <Legacy assets={assets} tasks={tasks} open={openForm} />
              )}

              <div className="eyebrow">GRID OPERATIONS</div>
              <div className="title">
                <h1>{titles[page]}</h1>
              </div>
              <p className="sub">
                {["Resident portal", "Fault reports"].includes(page)
                  ? "Community transformer reports"
                  : page === "Administration"
                    ? "Account access and approvals"
                    : "Shared workspace · Measurements refresh every 15 seconds"}
              </p>
              {![
                "Login",
                "Administration",
                "Resident portal",
                "Fault reports",
              ].includes(page) && (
                <div className="filters">
                  {select(
                    "Distribution zone",
                    zone,
                    ["All zones", ...zones],
                    setZone,
                  )}
                  {["Dashboard", "Monitoring"].includes(page) && (
                    <label>
                      <CalendarDays size={15} /> Period{" "}
                      <select
                        value={days}
                        onChange={(e) => setDays(+e.target.value)}
                      >
                        <option value="1">Last 24 hours</option>
                        <option value="7">Last 7 days</option>
                        <option value="30">Last 30 days</option>
                      </select>
                    </label>
                  )}
                </div>
              )}
              {["Resident portal", "Fault reports"].includes(page) && (
                <Community
                  key={page}
                  review={page === "Fault reports"}
                  readOnly={user.role === "superuser"}
                  assets={assets}
                />
              )}
              {page === "Dashboard" && (
                <>
                  <div className="metrics">
                    {metrics.map(([name, n, I, caption]) => (
                      <div key={name}>
                        <I size={19} />
                        <h3>{name}</h3>
                        <strong>{n}</strong>
                        <small>{caption}</small>
                      </div>
                    ))}
                  </div>
                  <div className="grid">
                    <section>
                      {hdr(
                        "Transformer loading trend",
                        <small>% of rated capacity</small>,
                      )}
                      <Trend data={trend} loading />
                    </section>
                    <section>
                      {hdr("Transformer loading", <Gauge size={18} />)}
                      {ranked.slice(0, 5).map((a) => (
                        <div className="bar" key={a.id}>
                          <div>
                            {a.name}
                            <b>{a.load}%</b>
                          </div>
                          <progress
                            max="100"
                            value={a.load}
                            className={a.load >= 90 ? "warn" : ""}
                          />
                        </div>
                      ))}
                      {!ranked.length && <p>No readings available.</p>}
                    </section>
                  </div>
                  <section>
                    {hdr(
                      "Active alerts",
                      btn("View alerts →", () => goto("Alerts")),
                    )}
                    <Table
                      headers={["Alert", "Asset", "Severity", "Status"]}
                      rows={open.map((a) => [
                        a.title,
                        a.asset,
                        <em>{a.severity}</em>,
                        a.status,
                      ])}
                    />
                  </section>
                </>
              )}
              {page === "Transformers" && (
                <section>
                  {hdr(
                    "Asset register",
                    btn("Register asset", () => assetEdit()),
                  )}
                  <div className="filters">
                    <input
                      aria-label="Search assets"
                      placeholder="Search name or asset ID"
                      value={q}
                      onChange={(e) => search(e.target.value)}
                    />
                  </div>
                  <Table
                    headers={[
                      "ID",
                      "Name",
                      "Type",
                      "Zone",
                      "Status",
                      "Loading",
                      "Action",
                    ]}
                    rows={assetRows}
                  />
                </section>
              )}
              {page === "Network map" && (
                <section>
                  {hdr(
                    "Asset locations",
                    <small>Amber indicates loading ≥90%</small>,
                  )}
                  <AssetMap assets={scoped} />
                </section>
              )}
              {page === "Monitoring" && (
                <>
                  <section>
                    {hdr("Average transformer loading")}
                    <Trend data={trend} loading />
                  </section>
                  <section>
                    {hdr("Latest measurements")}
                    <Table
                      headers={[
                        "Asset",
                        "Rated capacity",
                        "Loading",
                        "Oil temperature",
                        "Observed (local time)",
                        "Source / recorded by", "Reading age",
                        "Inspection flag",
                        "Action",
                      ]}
                      rows={scoped.map((a) => [
                        a.id,
                        a.capacity ? a.capacity + " kVA" : "—",
                        a.load == null ? "No reading" : a.load + "%",
                        a.temp == null ? "No reading" : a.temp + " °C",
                        a.observed
                          ? new Date(a.observed).toLocaleString()
                          : "—",
                        a.source === "SENSOR" ? "Sensor gateway" : a.recorder || "—", a.observed ? (Date.now()-new Date(a.observed).getTime()>24*60*60*1000 ? "Older than 24 hours" : "Within 24 hours") : "No reading",
                        a.temp >= 85 || a.load >= 90
                          ? "Review"
                          : a.temp == null || a.load == null
                            ? "Incomplete"
                            : "Below flag thresholds",
                        user.role === "engineer" && a.type === "Transformer"
                          ? btn("Record reading", () =>
                              openForm({
                                kind: "reading",
                                asset: a.id,
                                observed: new Date(
                                  Date.now() -
                                    new Date().getTimezoneOffset() * 60000,
                                )
                                  .toISOString()
                                  .slice(0, 16),
                              }),
                            )
                          : "—",
                      ])}
                    />
                  </section>
                </>
              )}
              {page === "Predictions" && (
                <>
                  <section>
                    {hdr("Current inspection flags")}
                    <Table
                      headers={[
                        "Asset",
                        "Assessment",
                        "Contributing factor",
                        "Source",
                      ]}
                      rows={scoped
                        .filter((a) => a.temp >= 85 || a.load >= 90)
                        .map((a) => [
                          a.id,
                          "Review advised",
                          a.load >= 90 ? "Loading ≥90%" : "Temperature ≥85 °C",
                          "Screening threshold",
                        ])}
                    />
                    <p>
                      Model predictions will appear here when the backend
                      prediction API is connected.
                    </p>
                  </section>
                </>
              )}
              {page === "Alerts" && (
                <section>
                  {hdr("Investigation queue")}
                  {select(
                    "Status",
                    filter,
                    ["All", "Open", "Acknowledged", "Assigned", "Resolved"],
                    setFilter,
                  )}
                  <Table
                    headers={[
                      "Condition",
                      "Asset",
                      "Severity",
                      "Status",
                      "Assigned to",
                      "Action",
                    ]}
                    rows={alarms
                      .filter((a) => filter === "All" || a.status === filter)
                      .map((a) => [
                        a.title,
                        a.asset,
                        a.severity,
                        a.status,
                        a.assignee || "Unassigned",
                        btn("Review", () => openForm({ ...a, kind: "alert" })),
                      ])}
                  />
                </section>
              )}
              {page === "Maintenance" && (
                <section>
                  {hdr(
                    "Work orders",
                    !scoped.length ? (
                      <small>Register a transformer first.</small>
                    ) : (
                      btn("Create task", () =>
                        openForm({
                          kind: "task",
                          asset: scoped[0]?.id,
                          title: "",
                          status: "Pending",
                          assignee: "",
                          findings: "",
                        }),
                      )
                    ),
                  )}
                  <Table
                    headers={[
                      "Task",
                      "Asset",
                      "Status",
                      "Assigned to",
                      "Action",
                    ]}
                    rows={jobs.map((t) => [
                      t.title,
                      t.asset,
                      t.status,
                      t.assignee || "Unassigned",
                      btn("Update", () => openForm({ ...t, kind: "task" })),
                    ])}
                  />
                </section>
              )}
              {page === "Reports" && (
                <section>
                  {hdr(
                    "Infrastructure report",
                    <div>
                      {btn("Export CSV", () =>
                        csv([
                          [
                            "Asset",
                            "Name",
                            "Type",
                            "Zone",
                            "Status",
                            "Loading (%)",
                          ],
                          ...scoped.map((a) => [
                            a.id,
                            a.name,
                            a.type,
                            a.zone,
                            a.status,
                            a.load,
                          ]),
                        ]),
                      )}{" "}
                      {btn("Print / PDF", () => window.print())}
                    </div>,
                  )}
                  <Table
                    headers={[
                      "Asset",
                      "Name",
                      "Type",
                      "Zone",
                      "Status",
                      "Loading",
                    ]}
                    rows={assetRows.map((r) => r.slice(0, 6))}
                  />
                </section>
              )}
              {page === "Administration" && <><AccountAdmin /><Gateways assets={assets}/></>}
            </>
          )}
        </article>
      </main>
      {form && (
        <dialog
          onCancel={() => edit(null)}
          aria-labelledby="formtitle"
          onKeyDown={(e) => {
            if (e.key === "Escape") edit(null);
          }}
        >
          <form onSubmit={submit} inert={saving}>
            <h2 id="formtitle">
              {form.kind === "asset"
                ? "Asset details"
                : form.kind === "alert"
                  ? "Review alert"
                  : form.kind === "reading"
                    ? "Record reading · " + form.asset
                    : "Maintenance task"}
            </h2>
            {form.kind === "reading" ? (
              <>
                {input("observed", "Observed at (local time)", {
                  type: "datetime-local",
                  required: true,
                  step: 1,
                })}
                {input("load", "Loading (% of rated capacity)", {
                  type: "number",
                  min: 0,
                  max: 99999.999,
                  step: 0.001,
                  required: true,
                })}
                {input("temp", "Oil temperature (°C)", {
                  type: "number",
                  min: -273.15,
                  max: 999.999,
                  step: 0.001,
                  required: true,
                })}
                <small>
                  Check both measurements before saving. Older readings enter
                  history without replacing the latest reading.
                </small>
              </>
            ) : form.kind === "asset" ? (
              <>
                {input("id", "Asset ID", {
                  required: true,
                  readOnly: form.editing,
                })}
                {input("name", "Asset name", { required: true })}

                {input("zone", "Distribution zone", {
                  required: true,
                  list: "zones",
                  maxLength: 80,
                })}
                <datalist id="zones">
                  {zones.map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
                {field("status", "Operational status", [
                  "Active",
                  "Inactive",
                  "Under maintenance",
                  "Unknown",
                ])}
                {input("capacity", "Rated capacity (kVA)", {
                  type: "number",
                  min: 0.001,
                  step: "any",
                })}
                {input("lat", "Latitude", {
                  type: "number",
                  min: -90,
                  max: 90,
                  step: "any",
                })}
                {input("lon", "Longitude", {
                  type: "number",
                  min: -180,
                  max: 180,
                  step: "any",
                })}
              </>
            ) : (
              <>
                {form.kind === "task" ? (
                  <>
                    {input("title", "Task title", { required: true })}
                    {field(
                      "asset",
                      "Asset",
                      assets.map((a) => a.id),
                    )}
                    {input("findings", "Inspection findings")}
                  </>
                ) : (
                  <p>
                    {form.title} · {form.asset} · {form.description}
                  </p>
                )}
                {field(
                  "status",
                  "Status",
                  form.kind === "task"
                    ? [
                        "Pending",
                        "Assigned",
                        "In progress",
                        "Completed",
                        "Requires investigation",
                      ]
                    : ["Open", "Acknowledged", "Assigned", "Resolved"],
                )}
                {input("assignee", "Assigned to", {
                  required: form.status === "Assigned",
                })}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div>
              <button type="button" onClick={() => edit(null)}>
                Cancel
              </button>{" "}
              <button disabled={saving} className="primary">
                Save changes
              </button>
            </div>
          </form>
        </dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(
  <>
    <PhotoBackdrop />
    <AuthGate>
      {(user, logout) => <App key={user.id} user={user} logout={logout} />}
    </AuthGate>
  </>,
);





