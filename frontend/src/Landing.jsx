import logo from "./assets/gridpulse-logo.png"; import React from "react";
import { ArrowRight, MapPin, ClipboardCheck, MessageCircle, ArrowUpRight, Gauge, TriangleAlert, Wrench } from "lucide-react";
import "./landing.css";

const steps = [
  [MapPin, "Report a problem", "Residents describe what happened, add a street or landmark and optionally attach a photo."],
  [ClipboardCheck, "Investigate the report", "An approved engineer reviews the details, identifies the transformer and records the next step."],
  [MessageCircle, "Follow the updates", "Residents can return to their report reference to see the status and updates from the engineer."],
];

export function Landing({ signedIn }) {
  return (
    <main className="landing">
      <div className="landing-inner">
        <nav className="public-nav" aria-label="Main">
          <a href="#home" className="brand"><b><img src={logo} alt="" /></b> GridPulse <small>AI</small></a>
          <a className="public-login" href={signedIn ? "#Dashboard" : "#sign-in"}>
            {signedIn ? "Open workspace" : "Sign in"} <ArrowUpRight size={17} />
          </a>
        </nav>
        <div className="intro">
          <p className="place"><MapPin size={16}/> Transformer monitoring & community reporting · South Africa</p>
          <h1>Monitor transformer health.<br/><span>Track fault reports.</span></h1>
          <p className="summary">Residents can report a suspected transformer fault and follow its progress. Engineers can compare equipment readings with community reports and plan inspections across distribution zones.</p>
          <a className="start" href={signedIn ? "#Dashboard" : "#register"}>{signedIn ? "Go to workspace" : "Create an account"} <ArrowRight size={19}/></a>
        </div>
        <section className="process" aria-labelledby="how-title">
          <h2 id="how-title">How residents report a fault</h2>
          <ol>{steps.map(([Icon,title,detail],index)=>
            <li key={title}><div className="step-icon"><Icon size={22}/><span>0{index+1}</span></div><h3>{title}</h3><p>{detail}</p></li>
          )}</ol>
        </section>
        <section className="process engineer-guide" aria-labelledby="engineer-title">
          <h2 id="engineer-title">How engineers plan maintenance</h2>
          <ol>
            <li><Gauge size={24}/><h3>Monitor loading and temperature</h3><p>Select a distribution zone. Check each transformer’s loading as a percentage of its rated capacity and its latest oil temperature in °C.</p></li>
            <li><TriangleAlert size={24}/><h3>Spot warning signs</h3><p>Review rising loads and temperature flags alongside resident reports. A flag prompts investigation. An inspection helps establish the cause.</p></li>
            <li><Wrench size={24}/><h3>Plan and track inspections</h3><p>Prioritise transformers that need attention, assign a maintenance task and record findings. Publish a progress update for the resident.</p></li>
          </ol>
          <p className="source-note">Engineers record measurements manually. Engineers and the superuser share transformer records, alerts and maintenance tasks.</p>
        </section>
        <footer>Reports stay within GridPulse. For emergencies, contact your electricity provider directly.</footer>
      </div>
    </main>
  );
}




