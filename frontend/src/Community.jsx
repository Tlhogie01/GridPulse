import React, { useEffect, useState } from "react";
import { api, json } from "./auth";
const stages = [
  "Submitted",
  "Under investigation",
  "Inspection scheduled",
  "Resolved",
];
const date = (t) =>
  new Date(t).toLocaleString("en-ZA", {
    timeZone: "Africa/Johannesburg",
    dateStyle: "medium",
    timeStyle: "short",
  });
export function Community({ review, assets, readOnly = false }) {
  const [coordinates, setCoordinates] = useState(null),
    [warnings, setWarnings] = useState([]),
    [records, setRecords] = useState([]),
    [message, setMessage] = useState(""),
    [selected, select] = useState("");
  const item = records.find((r) => r.id === selected);
  const refresh = () => api("reports").then(setRecords);
  useEffect(() => {
    refresh().catch((e) => setMessage(e.message));
  }, []);
  useEffect(() => {
    if(review) return;
    const check=()=>api("reports/warnings").then(setWarnings).catch(()=>setMessage("Could not refresh nearby transformer warnings."));
    check();
    const timer=setInterval(check,30000);
    return ()=>clearInterval(timer);
  },[review]);
  const [locating,setLocating] = useState(false);
  function locate(){
    if(!navigator.geolocation){setMessage("Location is unavailable on this device.");return;}
    setMessage("Requesting location permission…");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(p=>{
      setLocating(false);
      setCoordinates({latitude:p.coords.latitude,longitude:p.coords.longitude});
      setMessage("Location added. The closest mapped transformer will be suggested.");
    },()=>{setLocating(false);setMessage("Location unavailable. You can still submit the report.");},{enableHighAccuracy:true,timeout:15000});
  }
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form);
    const location = String(values.get("location")).trim(),
      description = String(values.get("description")).trim();
    if (!location || !description) {
      setMessage("Enter the location and describe the fault.");
      return;
    }
    try {
      const photo = values.get("photo");
      let image = null;
      if (photo?.size) {
        if (
          !["image/jpeg", "image/png"].includes(photo.type) ||
          photo.size > 512000
        )
          throw Error("Choose a JPEG or PNG up to 500 KB.");
        image = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(Error("The photo could not be read."));
          reader.readAsDataURL(photo);
        });
      }
      const { id } = await api(
        "reports",
        json("POST", { location, description, image, ...coordinates }),
      );
      form.reset();
      setCoordinates(null);
      await refresh();
      select(id);
      setMessage("Report saved. Your reference is " + id + ".");
    } catch (err) {
      setMessage(
        err.name === "QuotaExceededError"
          ? "Browser storage is full. Try submitting without a photo."
          : err.message,
      );
    }
  }
  async function update(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form),
      note = String(values.get("note")).trim();
    if (!note) {
      setMessage("Enter an update for the resident.");
      return;
    }
    try {
      await api(
        "reports/" + selected,
        json("PATCH", {
          status: values.get("status"),
          asset: values.get("asset"),
          note,
        }),
      );
      await refresh();
      form.elements.note.value = "";
      setMessage("Update published to the resident timeline.");
    } catch {
      setMessage("Update could not be saved.");
    }
  }
  return (
    <>
      <p>
        {review
          ? "Review reports submitted by residents."
          : "Your reports and photos are shared with approved engineers."}
      </p>
      {!review && warnings.length>0 && <section aria-label="Nearby transformer warnings" role="status">
        <h2>Nearby transformer loading warning</h2>
        <p>Recent sensor or engineer-entered readings show high loading within 2 km of a location you reported. A power outage is possible, but these readings do not confirm one. Contact your electricity provider for official updates.</p>
        {warnings.map(w=><p key={w.id}><strong>{w.name}</strong> · {w.loading}% loading · {w.distance_km} km away · measured {date(w.observed_at)} SAST</p>)}
      </section>}
      {!review && (
        <section>
          <h2>Report a suspected transformer fault</h2>
          <form onSubmit={submit}>
            <label>
              Location or nearby landmark
              <input
                name="location"
                placeholder="Street or landmark in your area"
                required
                maxLength={180}
              />
            </label>
            <label>
              What did you observe?
              <textarea name="description" required maxLength={1200} rows={3} />
            </label>
            <label>
              Optional photo · JPEG or PNG, up to 500 KB
              <input name="photo" type="file" accept="image/jpeg,image/png" />
            </label>
            <small>Optional. Use your location only at the fault site. GridPulse saves the coordinates with your report for transformer matching and nearby warnings.</small>
            {coordinates ? <button type="button" onClick={()=>{setCoordinates(null);setMessage("Location removed.");}}>Remove location</button>
              : <button type="button" disabled={locating} onClick={locate}>Use my location</button>}
            <button className="primary" disabled={locating}>Submit report</button>
          </form>
        </section>
      )}
      <p role="status">{message}</p>
      <section>
        <h2>{review ? "Investigation queue" : "My reports"}</h2>
        {!records.length ? (
          <p>No reports submitted yet.</p>
        ) : (
          <div className="case-list">
            {records.map((r) => (
              <button
                key={r.id}
                aria-pressed={selected === r.id}
                onClick={() => {
                  select(r.id);
                  setMessage("");
                }}
              >
                <b>{r.id}</b> · {r.location} · {r.history.at(-1).status}
              </button>
            ))}
          </div>
        )}
      </section>
      {item && (
        <section key={item.id}>
          <h2>
            {item.id} · {item.location}
          </h2>
          <p>{item.description}</p><p>Related transformer: {item.asset || "Awaiting identification"}{item.asset && item.latitude!=null ? " (nearest mapped transformer, subject to engineer review)" : ""}</p>
          {item.image && (
            <img
              className="evidence"
              alt="Photo attached to the fault report"
              src={item.image}
            />
          )}
          <h3>Report history</h3>
          <ol>
            {item.history.map((h, i) => (
              <li key={i}>
                <b>{h.status}</b> · {date(h.time)} SAST
                <br />
                {h.note}
              </li>
            ))}
          </ol>
          {review && !readOnly && (
            <form onSubmit={update}>
              <label>
                Related transformer
                <select name="asset" defaultValue={item.asset}>
                  <option value="">Awaiting identification</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id} · {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Report status
                <select name="status" defaultValue={item.history.at(-1).status}>
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Update visible to the resident
                <textarea name="note" required maxLength={800} rows={2} />
              </label>
              <button className="primary">Publish update</button>
            </form>
          )}
        </section>
      )}
    </>
  );
}




