"use client";
import { useEffect,useState } from "react";
import { librarySchema,mergeLibraries,type Library,type Field,type Template,type Statblock } from "@/lib/statblocks";
import StatblockCard from "@/app/components/statblock-card";

const uid=()=>crypto.randomUUID();
const newField=():Field=>({id:uid(),label:"New field",kind:"text",section:"",options:[],sources:[]});
const kinds:Field["kind"][]=["text","number","longtext","boolean","select","sum"];
export default function StatblockClient({campaignId}:{campaignId:number}){
  const url="/api/campaigns/"+campaignId+"/statblocks";
  const [library,setLibrary]=useState<Library|null>(null);
  const [revision,setRevision]=useState<string|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [tab,setTab]=useState<"blocks"|"templates"|"transfer">("blocks");
  const [selected,setSelected]=useState("");
  const [templateId,setTemplateId]=useState("");
  const [query,setQuery]=useState("");
  const [transfer,setTransfer]=useState("");
  const [pages,setPages]=useState<{slug:string;frontmatter?:{name?:string}}[]>([]);
  const [dice,setDice]=useState("2d6");
  const [roll,setRoll]=useState("");
  useEffect(()=>{const abort=new AbortController();fetch("/api/campaigns/"+campaignId+"/pages",{signal:abort.signal}).then(r=>r.ok?r.json():null).then(d=>setPages(d?.pages??[])).catch(()=>{});return()=>abort.abort();},[campaignId]);
  async function load(){
    setBusy(true);setError("");
    try{const r=await fetch(url,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);setLibrary(d.library);setRevision(d.revision);setDirty(false);}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  useEffect(()=>{void load();},[url]);
  useEffect(()=>{if(!dirty)return;const listener=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",listener);return()=>window.removeEventListener("beforeunload",listener);},[dirty]);
  function change(next:Library){setLibrary(next);setDirty(true);setError("");}
  async function save(){
    if(!library)return;
    const check=librarySchema.safeParse(library);
    if(!check.success){setError(check.error.issues.slice(0,5).map(i=>i.message).join("; "));return;}
    setBusy(true);setError("");
    try{const r=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({library:check.data,revision})});const d=await r.json();if(!r.ok)throw Error(d.error);setLibrary(d.library);setRevision(d.revision);setDirty(false);}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  if(!library)return <section className="panel"><p role="status">{error||"Loading library…"}</p><button disabled={busy} onClick={load}>Retry</button></section>;
  const active=library.blocks.find(b=>b.id===selected);
  const template=library.templates.find(t=>t.id===templateId);
  const activeTemplate=library.templates.find(t=>t.id===active?.templateId);
  const updateBlock=(b:Statblock)=>change({...library,blocks:library.blocks.map(x=>x.id===b.id?b:x)});
  const updateTemplate=(t:Template)=>change({...library,templates:library.templates.map(x=>x.id===t.id?t:x)});
  function newBlock(){
    const t=template||library!.templates[0];if(!t)return;
    const b:Statblock={id:uid(),templateId:t.id,name:"New statblock",pageSlugs:[],notes:"",values:{}};
    change({...library!,blocks:[...library!.blocks,b]});setSelected(b.id);
  }
  function newTemplate(){
    const t:Template={id:uid(),name:"New template",system:"Generic",columns:2,fields:[newField()]};
    change({...library!,templates:[...library!.templates,t]});setTemplateId(t.id);
  }
  function exportData(data:unknown,name:string){
    const link=document.createElement("a");const objectUrl=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));link.href=objectUrl;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }
  function importData(){
    try{const parsed=librarySchema.parse(JSON.parse(transfer));const merged=mergeLibraries(library!,parsed);change(merged);setTransfer("");}
    catch(e){setError("Import failed: "+(e instanceof Error?e.message:"Invalid JSON"));}
  }
  return <section className="statblock-studio">
    <div className="statblock-actions"><button onClick={()=>setTab("blocks")}>Library</button><button onClick={()=>setTab("templates")}>Templates</button><button onClick={()=>setTab("transfer")}>Import / Export</button><button disabled={busy||!dirty} onClick={save}>Save changes</button><button disabled={busy} onClick={()=>{if(!dirty||window.confirm("Discard unsaved edits?"))void load();}}>Reload</button><span role="status">{busy?"Working…":dirty?"Unsaved changes":"Saved"}</span></div>
    <div className="statblock-actions"><label>Dice (NdM ± modifier)<input value={dice} onChange={e=>setDice(e.target.value)}/></label><button onClick={()=>{const m=/^(\\d{1,2})d(\\d{1,4})([+-]\\d{1,5})?$/.exec(dice.replace(/\\s/g,"").toLowerCase());if(!m||Number(m[1])<1||Number(m[2])<2){setRoll("Use an expression such as 2d6+3.");return;}const rolls=Array.from({length:Number(m[1])},()=>1+Math.floor(Math.random()*Number(m[2])));const mod=Number(m[3]||0);setRoll("["+rolls.join(", ")+"] "+(mod>=0?"+":"")+mod+" = "+(rolls.reduce((a,b)=>a+b,0)+mod));}}>Roll</button><span role="status">{roll}</span></div>
    {error&&<p role="alert" className="statblock-error">{error}</p>}
    <fieldset disabled={busy} className="statblock-fieldset">
    {tab==="blocks"&&<div className="statblock-workspace"><aside>
      <label>Template for new entry<select value={templateId} onChange={e=>setTemplateId(e.target.value)}><option value="">Default template</option>{library.templates.map(t=><option key={t.id} value={t.id}>{t.name} ({t.system})</option>)}</select></label>
      <button disabled={!library.templates.length} onClick={newBlock}>New statblock</button>
      <input aria-label="Search statblocks" placeholder="Search statblocks" value={query} onChange={e=>setQuery(e.target.value)}/>
      {library.blocks.filter(b=>[b.name,library.templates.find(t=>t.id===b.templateId)?.system||"",library.templates.find(t=>t.id===b.templateId)?.name||""].join(" ").toLowerCase().includes(query.toLowerCase())).map(b=><button key={b.id} type="button" aria-pressed={selected===b.id} onClick={()=>setSelected(b.id)}>{b.name}</button>)}
    </aside><div>{active&&activeTemplate?<><div className="statblock-form">
      <label>Name<input value={active.name} onChange={e=>updateBlock({...active,name:e.target.value})}/></label>
      <div><strong>Linked wiki articles</strong><p className="muted">The same statblock appears in every selected article's GM preview.</p>
      <select aria-label="Attach article" value="" onChange={e=>{if(e.target.value&&!active.pageSlugs.includes(e.target.value))updateBlock({...active,pageSlugs:[...active.pageSlugs,e.target.value]});}}><option value="">Attach an article…</option>{pages.filter(p=>!active.pageSlugs.includes(p.slug)).map(p=><option key={p.slug} value={p.slug}>{p.frontmatter?.name||p.slug}</option>)}</select>
      {active.pageSlugs.map(slug=><div key={slug} className="statblock-actions"><a href={"/campaigns/"+campaignId+"/pages/"+encodeURIComponent(slug)}>{pages.find(p=>p.slug===slug)?.frontmatter?.name||slug}</a><button type="button" onClick={()=>updateBlock({...active,pageSlugs:active.pageSlugs.filter(s=>s!==slug)})}>Detach</button></div>)}</div>
      {activeTemplate.fields.filter(f=>f.kind!=="sum").map(f=>{
        const v=active.values[f.id];const put=(value:string|number|boolean)=>updateBlock({...active,values:{...active.values,[f.id]:value}});
        return <label key={f.id}>{f.label}{f.kind==="boolean"?<input type="checkbox" checked={v===true} onChange={e=>put(e.target.checked)}/>:f.kind==="select"?<select value={String(v??"")} onChange={e=>put(e.target.value)}><option value="">Choose…</option>{f.options.map(o=><option key={o}>{o}</option>)}</select>:f.kind==="longtext"?<textarea value={String(v??"")} onChange={e=>put(e.target.value)}/>:f.kind==="number"?<input type="number" value={typeof v==="number"?v:""} onChange={e=>{if(e.target.value===""){const values={...active.values};delete values[f.id];updateBlock({...active,values});}else if(Number.isFinite(e.target.valueAsNumber))put(e.target.valueAsNumber);}}/>:<input value={String(v??"")} onChange={e=>put(e.target.value)}/>}</label>;
      })}
      <label>GM notes<textarea value={active.notes} onChange={e=>updateBlock({...active,notes:e.target.value})}/></label>
      <div className="statblock-actions"><button onClick={()=>{const copy={...active,id:uid(),name:active.name+" (copy)"};change({...library,blocks:[...library.blocks,copy]});setSelected(copy.id);}}>Duplicate</button><button onClick={()=>{if(window.confirm("Delete this statblock?")){change({...library,blocks:library.blocks.filter(b=>b.id!==active.id)});setSelected("");}}}>Delete</button></div>
      </div><StatblockCard block={active} template={activeTemplate}/></>:<p>Select or create a statblock.</p>}</div></div>}
    {tab==="templates"&&<div className="statblock-workspace"><aside><button onClick={newTemplate}>New template</button>{library.templates.map(t=><button aria-pressed={t.id===templateId} key={t.id} onClick={()=>setTemplateId(t.id)}>{t.name} · {t.system}</button>)}</aside>
      <div>{template?<div className="statblock-form"><label>Name<input value={template.name} onChange={e=>updateTemplate({...template,name:e.target.value})}/></label><label>Game system<input value={template.system} onChange={e=>updateTemplate({...template,system:e.target.value})}/></label><label>Columns<select value={template.columns} onChange={e=>updateTemplate({...template,columns:Number(e.target.value)})}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
      {template.fields.map((f,i)=>{
        const inUse=library.blocks.some(b=>b.templateId===template.id&&b.values[f.id]!==undefined);
        const patch=(p:Partial<Field>)=>updateTemplate({...template,fields:template.fields.map(x=>x.id===f.id?{...x,...p}:x)});
        const move=(offset:number)=>{const fields=[...template.fields];[fields[i],fields[i+offset]]=[fields[i+offset],fields[i]];updateTemplate({...template,fields});};
        return <div className="statblock-field" key={f.id}><label>Field label<input value={f.label} onChange={e=>patch({label:e.target.value})}/></label><label>Section<input value={f.section} onChange={e=>patch({section:e.target.value})}/></label><label>Type<select disabled={inUse} value={f.kind} onChange={e=>patch({kind:e.target.value as Field["kind"]})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
        {f.kind==="select"&&<label>Options (one per line)<textarea disabled={inUse} value={f.options.join("\n")} onChange={e=>patch({options:e.target.value.split("\n")})}/></label>}
        {f.kind==="sum"&&<div>Numeric fields to sum{template.fields.filter(x=>x.kind==="number").map(x=><label key={x.id}><input type="checkbox" checked={f.sources.includes(x.id)} onChange={e=>patch({sources:e.target.checked?[...f.sources,x.id]:f.sources.filter(s=>s!==x.id)})}/>{x.label}</label>)}</div>}
        <div className="statblock-actions"><button disabled={i===0} onClick={()=>move(-1)}>Up</button><button disabled={i===template.fields.length-1} onClick={()=>move(1)}>Down</button><button disabled={inUse||template.fields.some(x=>x.kind==="sum"&&x.sources.includes(f.id))} onClick={()=>updateTemplate({...template,fields:template.fields.filter(x=>x.id!==f.id)})}>Remove</button></div></div>;
      })}
      <button onClick={()=>updateTemplate({...template,fields:[...template.fields,newField()]})}>Add field</button>
      <div className="statblock-actions"><button onClick={()=>{const t={...template,id:uid(),name:template.name+" (copy)"};change({...library,templates:[...library.templates,t]});setTemplateId(t.id);}}>Duplicate template</button><button onClick={()=>exportData({version:1,templates:[template],blocks:[]},"statblock-template.json")}>Export template package</button><button disabled={library.blocks.some(b=>b.templateId===template.id)} onClick={()=>{if(window.confirm("Delete template?")){change({...library,templates:library.templates.filter(t=>t.id!==template.id)});setTemplateId("");}}}>Delete template</button></div>
      </div>:<p>Select or create a template.</p>}</div></div>}
    {tab==="transfer"&&<div className="statblock-form"><p>Export a portable JSON library or import a template package. Imports reuse identical records and reject conflicting IDs without overwriting; save to persist.</p><button onClick={()=>exportData(library,"statblocks.json")}>Export full library</button><label>Paste exported JSON<textarea rows={14} value={transfer} onChange={e=>setTransfer(e.target.value)}/></label><input aria-label="Open JSON file" type="file" accept=".json,application/json" onChange={async e=>{const file=e.target.files?.[0];if(file){if(file.size>4000000){setError("File too large.");return;}setTransfer(await file.text());}}}/><button onClick={importData}>Import into draft</button></div>}
    </fieldset>
  </section>;
}
