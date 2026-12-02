import React,{useEffect,useState} from "react";
import {api,json} from "./auth";
export function Gateways({assets}){
 const [devices,setDevices]=useState([]),[error,setError]=useState(""),[token,setToken]=useState(null),[busy,setBusy]=useState(false);
 async function refresh(){setDevices(await api("admin/gateways"))}
 useEffect(()=>{refresh().catch(()=>setError("Could not load gateways."))},[]);
 async function create(e){
  e.preventDefault();setBusy(true);setError("");
  const data=new FormData(e.currentTarget);
  try{const result=await api("admin/gateways",json("POST",{name:data.get("name"),asset:data.get("asset"),simulated:data.has("simulated")}));setToken(result.token);await refresh()}
  catch(err){setError(err.message)}finally{setBusy(false)}
 }
 async function revoke(id){try{await api("admin/gateways/"+id,{method:"DELETE"});await refresh()}catch(e){setError(e.message)}}
 return <section><h2>Sensor gateways</h2>
 <p>Each gateway is bound to one transformer. Simulation gateways do not change operational readings or warnings.</p>
 <form onSubmit={create}>
 <label>Gateway name<input name="name" required maxLength={160}/></label>
 <label>Transformer<select name="asset" required defaultValue=""><option value="" disabled>Select transformer</option>{assets.filter(a=>a.type==="Transformer").map(a=><option key={a.id} value={a.id}>{a.id} · {a.name}</option>)}</select></label>
 <label><input type="checkbox" name="simulated" defaultChecked/> Simulation gateway</label>
 <button disabled={busy || !assets.length}>Create gateway</button></form>
 {token && <div role="status"><p>Copy this credential now. It will not be shown again.</p><code style={{overflowWrap:"anywhere"}}>{token}</code><p><button onClick={()=>setToken(null)}>Dismiss credential</button></p></div>}
 {error && <p role="alert">{error}</p>}
 <ul>{devices.map(d=><li key={d.id}>{d.name} · {d.asset} · {d.simulated?"Simulation":"Operational"} · {d.active?"Active":"Revoked"} {d.observed && <> · Latest {d.load}% / {d.temp} °C · {new Date(d.observed).toLocaleString()}</>} {d.active && <button onClick={()=>revoke(d.id)}>Revoke</button>}</li>)}</ul>
 </section>
}

