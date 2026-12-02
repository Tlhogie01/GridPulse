import React, { useEffect, useState } from "react";
import { Landing } from "./Landing";
import { Recovery } from "./Recovery";
import logo from "./assets/gridpulse-logo.png";
import { api, json } from "./auth";
export function AuthGate({ children }) {
  const [route, setRoute] = useState(location.hash);
  const [user, setUser] = useState(null),
    [loading, wait] = useState(true),
    [register, mode] = useState(() => location.hash === "#register"),
    [role, choose] = useState("consumer"),
    [message, say] = useState(""),
    [busy, working] = useState(false);
  useEffect(() => {
    const syncMode = () => {
      setRoute(location.hash);
      mode(location.hash === "#register");
      say("");
    };
    window.addEventListener("hashchange", syncMode);
    let active = true;
    const end = () => {
      setUser(null);
      say("");
    };
    window.addEventListener("gridpulse-signed-out", end);
    api("auth/me")
      .then((u) => active && setUser(u))
      .catch((e) => {
        if (active && e.status !== 401)
          say("Account service unavailable. Try again shortly.");
      })
      .finally(() => active && wait(false));
    return () => {
      window.removeEventListener("hashchange", syncMode);
      active = false;
      window.removeEventListener("gridpulse-signed-out", end);
    };
  }, []);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form),
      email = fields.get("email").trim(),
      password = fields.get("password");
    working(true);
    say("");
    try {
      if (register) {
        await api(
          "auth/register",
          json("POST", {
            name: fields.get("name").trim(),
            email,
            password,
            role,
          }),
        );
        history.replaceState(null, "", "#sign-in");
        form.reset();
        mode(false);
        say(
          "Registration received. A superuser must approve your account before you can sign in.",
        );
      } else {
        await api("auth/login", {
          method: "POST",
          body: new URLSearchParams({ email, password }),
        });
        setUser(await api("auth/me"));
      }
    } catch (err) {
      say(err.message);
    } finally {
      working(false);
    }
  }
  async function logout() {
    try {
      await api("auth/logout", { method: "POST" });
      history.replaceState(null, "", "#sign-in");
      setRoute("#sign-in");
      setUser(null);
      mode(false);
      say("Signed out.");
    } catch (e) {
      say(e.message);
    }
  }
  if (route === "#home" || (!route && !user))
    return <Landing signedIn={!!user} />;
  if (loading)
    return <main className="auth-shell">Checking your session…</main>;
  if (route === "#forgot-password" || route.startsWith("#reset-password")) {
    return (
      <Recovery
        key={route}
        route={route}
        onComplete={async () => {
          history.replaceState(null, "", "#sign-in");
          if (user) await api("auth/me").catch(() => setUser(null));
          mode(false);
          setRoute("#sign-in");
          say("Password updated. Sign in with your new password.");
        }}
      />
    );
  }
  if (user)
    return (
      <>
        {message && <div role="status">{message}</div>}
        {children(user, logout)}
      </>
    );
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <a href="#home" className="auth-route-link">
          ← Home
        </a>
        <div className="brand">
          <b>
            <img src={logo} alt="" />
          </b>
          GridPulse AI
        </div>
        <h1>{register ? "Create an account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Choose how you’ll use GridPulse."
            : "Sign in to your GridPulse workspace."}
        </p>
        <form onSubmit={submit} key={String(register)}>
          {register && (
            <>
              <label>
                Account type
                <select value={role} onChange={(e) => choose(e.target.value)}>
                  <option value="consumer">Consumer / resident</option>
                  <option value="engineer">Maintenance engineer</option>
                </select>
              </label>
              <small>New accounts require superuser approval.</small>
              <label>
                Full name
                <input
                  name="name"
                  autoComplete="name"
                  maxLength={160}
                  required
                />
              </label>
            </>
          )}
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="username"
              maxLength={320}
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={register ? 12 : 1}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
              required
            />
          </label>
          {!register && (
            <div className="auth-recovery">
              <a className="auth-route-link" href="#forgot-password">
                Forgot password?
              </a>
            </div>
          )}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Please wait…" : register ? "Register" : "Sign in"}
          </button>
        </form>
        <p role="status">{message}</p>
        <p className="auth-switch">
          {register ? "Already have an account?" : "Don’t have an account?"}{" "}
          <a
            className="auth-route-link"
            href={register ? "#sign-in" : "#register"}
            aria-disabled={busy}
            onClick={(e) => {
              if (busy) e.preventDefault();
            }}
          >
            {register ? "Sign in" : "Create an account"}
          </a>
        </p>
      </section>
    </main>
  );
}

