import React, { useState, useEffect } from "react";
import { api, json } from "./auth";
export function AccountAdmin() {
  const [accounts, set] = useState([]),
    [edit, select] = useState(null),
    [query, search] = useState(""),
    [message, say] = useState("Loading accounts…"),
    [busy, wait] = useState(false);
  const [mail, setMail] = useState(null);
  async function refresh() {
    set(await api("admin/accounts"));
    setMail(await api("admin/accounts/mail"));
  }
  useEffect(() => {
    refresh()
      .then(() => say(""))
      .catch((e) => say(e.message));
  }, []);
  async function save(e) {
    e.preventDefault();
    wait(true);
    try {
      await api(
        "admin/accounts/" + edit.id,
        json("PATCH", { name: edit.name.trim(), active: edit.active }),
      );
      select(null);
      await refresh();
      say("Account updated.");
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  const rows = accounts.filter((a) =>
    (a.name + " " + a.email).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section>
      <h2>Consumer and engineer accounts</h2>
      {mail && (
        <p>
          {mail.configured
            ? "Email settings are present. Check the recipient’s inbox to confirm delivery."
            : "Account email is paused. Check the sender, website URL and mail credentials. On Render Free, use the Gmail API."}{" "}
          Queued notifications at last refresh: {mail.queued}.
        </p>
      )}
      <p>
        Verify each applicant and their requested role before approving access.
        Disabling an account blocks subsequent protected requests.
      </p>
      <label>
        Find an account
        <input
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Name or email"
        />
      </label>
      <button onClick={() => refresh().catch((e) => say(e.message))}>
        Refresh accounts
      </button>
      <p role="status">{message}</p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Name", "Email", "Role", "Access", ""].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td>{a.name}</td>
                <td>{a.email}</td>
                <td>{a.role === "CONSUMER" ? "Consumer" : "Engineer"}</td>
                <td>
                  {a.pending
                    ? "Pending approval"
                    : a.active
                      ? "Enabled"
                      : "Disabled"}
                </td>
                <td>
                  <button
                    onClick={() =>
                      select({ ...a, active: a.pending || a.active })
                    }
                  >
                    {a.pending ? "Review" : "Manage"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && !message && <p>No matching accounts.</p>}
      </div>
      {edit && (
        <form onSubmit={save}>
          <h3>
            {edit.pending ? "Review" : "Manage"} {edit.email} ·{" "}
            {edit.role === "CONSUMER" ? "Consumer" : "Engineer"}
          </h3>
          <label>
            Display name
            <input
              required
              maxLength={160}
              value={edit.name}
              onChange={(e) => select({ ...edit, name: e.target.value })}
            />
          </label>
          <label>
            {edit.pending ? "Access after approval" : "Account access"}
            <select
              disabled={edit.pending}
              value={edit.active ? "enabled" : "disabled"}
              onChange={(e) =>
                select({ ...edit, active: e.target.value === "enabled" })
              }
            >
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </label>
          <button className="primary" disabled={busy}>
            {edit.pending ? "Approve account" : "Save account"}
          </button>{" "}
          <button type="button" onClick={() => select(null)}>
            Cancel
          </button>
        </form>
      )}
    </section>
  );
}
