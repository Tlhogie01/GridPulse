import React, {useState} from "react";
import {Zap} from "lucide-react";
import {api,json} from "./auth";

export function Recovery({route, onComplete}) {
  const resetting = route.startsWith("#reset-password");
  const token = route.split("/")[1];
  const [invalid,setInvalid] = useState(resetting && !/^[a-f0-9]{64}$/.test(token));
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [requested,setRequested] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if(busy) return;
    const fields = new FormData(event.currentTarget);
    setMessage("");
    setBusy(true);
    try {
      if (resetting) {
        const password = fields.get("password");
        if (password !== fields.get("confirm")) {
          setMessage("The passwords do not match.");
          return;
        }
        await api("auth/reset-password",json("POST",{token,password}));
        onComplete();
      } else {
        await api("auth/forgot-password",json("POST",{email:fields.get("email").trim()}));
        setRequested(true);
        setMessage("If this email belongs to an active consumer or engineer, check your inbox for a link. It expires in 30 minutes. Allow two minutes before requesting another.");
      }
    } catch(error) {
      if(error.status===410) setInvalid(true);
      else setMessage(error.status===503 ? "Email recovery is unavailable. Contact your GridPulse administrator." :
        error.status===429 ? "Please wait a few minutes and try again." : error.message);
    } finally {setBusy(false)}
  }

  return <main className="auth-shell"><section className="auth-card">
    <div className="brand"><b><Zap/></b> GridPulse AI</div>
    <h1>{resetting ? "Choose a new password" : "Forgot password?"}</h1>
    {invalid ? <p>This link has expired or is invalid. <a className="auth-route-link" href="#forgot-password">Request a new link</a></p> :
     !requested && <form onSubmit={submit}>
      {resetting ? <>
        <label>New password<input type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
        <label>Confirm new password<input type="password" name="confirm" autoComplete="new-password" required maxLength={128}/></label>
      </> : <>
        <p>Enter the email address you registered with GridPulse.</p>
        <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={320}/></label>
      </>}
      <button className="primary" disabled={busy}>{busy ? "Please wait…" : resetting ? "Save new password" : "Email reset link"}</button>
    </form>}
    <p role="status">{message}</p>
    <p className="auth-switch"><a className="auth-route-link" href="#sign-in">Back to sign in</a></p>
  </section></main>;
}
