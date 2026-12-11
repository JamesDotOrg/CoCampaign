import { displayValue,type Statblock,type Template } from "@/lib/statblocks";

export default function StatblockCard({block,template}:{block:Statblock;template:Template}){
  const sections=Array.from(new Set(template.fields.map(f=>f.section)));
  return <section className="statblock-card">
    <header><h2>{block.name}</h2><p className="muted">{template.system} · {template.name}</p></header>
    {sections.map(section=><div key={section}>{section&&<h3>{section}</h3>}
      <dl className="statblock-grid" style={{gridTemplateColumns:"repeat("+template.columns+", minmax(0,1fr))"}}>
        {template.fields.filter(f=>f.section===section).map(f=><div key={f.id} style={f.kind==="longtext"?{gridColumn:"1 / -1"}:undefined}><dt>{f.label}</dt><dd>{displayValue(f,block)}</dd></div>)}
      </dl></div>)}
    {block.notes&&<p className="statblock-notes">{block.notes}</p>}
  </section>;
}
