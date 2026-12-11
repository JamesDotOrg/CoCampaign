import type { CSSProperties } from "react";
import { displayValue,type Statblock,type Template } from "@/lib/statblocks";
export default function StatblockCard({block,template}:{block:Statblock;template:Template}){
  const sections=Array.from(new Set(template.fields.map(f=>f.section)));
  const appearance=template.appearance;
  const style={"--statblock-accent":appearance?.accent||"var(--accent)"} as CSSProperties;
  return <section className="statblock-card" data-style={appearance?.style||"framed"} data-density={appearance?.density||"comfortable"} style={style}>
    <header><h2>{block.name}</h2><p className="muted">{template.system} · {template.name}</p></header>
    {sections.map(section=><div key={section}>{section&&<h3>{section}</h3>}
      <dl className="statblock-grid" style={{gridTemplateColumns:"repeat("+template.columns+", minmax(0,1fr))"}}>
        {template.fields.filter(f=>f.section===section).map(f=><div key={f.id} style={{gridColumn:"span "+Math.min(template.columns,f.span??(f.kind==="longtext"?template.columns:1))}}><dt>{f.label}{f.visibility!=="players"&&<span className="statblock-private"> · GM</span>}</dt><dd>{displayValue(f,block)}</dd></div>)}
      </dl></div>)}
    {block.notes&&<div className="statblock-notes"><strong>GM notes</strong><p>{block.notes}</p></div>}
  </section>;
}
