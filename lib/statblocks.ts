import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const key = id.refine(x => !["constructor","prototype","__proto__"].includes(x));
const field = z.object({
  id: key, label: z.string().trim().min(1).max(100),
  kind: z.enum(["text","number","longtext","boolean","select","sum"]),
  section: z.string().max(100).default(""),
  options: z.array(z.string().min(1).max(100)).max(50).default([]),
  sources: z.array(key).max(50).default([])
});
const template = z.object({
  id, name: z.string().trim().min(1).max(120), system: z.string().max(100),
  columns: z.number().int().min(1).max(4),
  fields: z.array(field).max(100)
});
const value = z.union([z.string().max(20000),z.number().finite(),z.boolean()]);
const block = z.object({
  id, templateId: id, name: z.string().trim().min(1).max(120),
  pageSlugs: z.array(z.string().min(1).max(200)).max(100).default([]),
  values: z.record(key,value), notes: z.string().max(20000).default("")
});
export const librarySchema = z.object({
  version: z.literal(1), templates: z.array(template).max(100),
  blocks: z.array(block).max(2000)
}).superRefine((data,ctx)=>{
  function problem(message:string){ctx.addIssue({code:z.ZodIssueCode.custom,message});}
  function unique(xs:string[]){return new Set(xs).size===xs.length;}
  if(!unique(data.templates.map(t=>t.id)) || !unique(data.blocks.map(b=>b.id))) problem("Duplicate IDs.");
  for(const t of data.templates){
    if(!unique(t.fields.map(f=>f.id))) problem("Duplicate field IDs in "+t.name);
    for(const f of t.fields){
      if(f.kind==="select" && (!f.options.length || !unique(f.options))) problem("Select fields need unique options.");
      if(f.kind==="sum" && (!f.sources.length || !unique(f.sources) || f.sources.some(s=>!t.fields.some(n=>n.id===s && n.kind==="number")))) problem("Calculated sums must reference numeric fields.");
    }
  }
  for(const b of data.blocks){
    if(!unique(b.pageSlugs)) problem("Duplicate article links in "+b.name);
    const t=data.templates.find(t=>t.id===b.templateId);
    if(!t){problem("Unknown template for "+b.name);continue;}
    for(const [k,v] of Object.entries(b.values)){
      const f=t.fields.find(f=>f.id===k);
      if(!f || f.kind==="sum" || (f.kind==="number" ? typeof v!=="number" : f.kind==="boolean" ? typeof v!=="boolean" : typeof v!=="string") || (f?.kind==="select" && v!=="" && !f.options.includes(String(v)))) problem("Invalid value for "+b.name+": "+k);
    }
  }
});
export type Library = z.infer<typeof librarySchema>;
export type Template = Library["templates"][number];
export type Field = Template["fields"][number];
export type Statblock = Library["blocks"][number];
export function displayValue(f:Field,b:Statblock):string {
  if(f.kind==="sum") return String(f.sources.reduce((n,k)=>n+(typeof b.values[k]==="number"?Number(b.values[k]):0),0));
  const v=b.values[f.id]; return v===undefined||v===""?"—":typeof v==="boolean"?(v?"Yes":"No"):String(v);
}
export function starterLibrary():Library {
  const make=(id:string,label:string,kind:Field["kind"],section:string):Field=>({id,label,kind,section,options:[],sources:[]});
  return {version:1,blocks:[],templates:[
    {id:"generic-npc",name:"NPC / Creature",system:"Generic",columns:3,fields:[make("role","Role","text","Identity"),make("health","Health","number","Attributes"),make("defense","Defense","number","Attributes"),make("speed","Speed","number","Attributes"),make("abilities","Abilities","longtext","Abilities"),make("equipment","Equipment","longtext","Abilities")]},
    {id:"generic-item",name:"Item / Equipment",system:"Generic",columns:2,fields:[make("type","Type","text","Properties"),make("cost","Cost","number","Properties"),make("description","Description","longtext","Details")]},
    {id:"generic-vehicle",name:"Vehicle",system:"Generic",columns:3,fields:[make("crew","Crew","number","Attributes"),make("speed","Speed","number","Attributes"),make("durability","Durability","number","Attributes"),make("systems","Systems","longtext","Details")]},
    {id:"generic-spell",name:"Spell / Power",system:"Generic",columns:2,fields:[make("range","Range","text","Properties"),make("cost","Cost","text","Properties"),make("effect","Effect","longtext","Details")]}
  ]};
}

/** Reuse identical starter templates and reject conflicting IDs without overwriting. */
export function mergeLibraries(current:Library,incoming:Library):Library {
  function merge<T extends {id:string}>(a:T[],b:T[]):T[]{
    const items=new Map(a.map(x=>[x.id,x]));
    for(const item of b){
      const previous=items.get(item.id);
      if(previous&&JSON.stringify(previous)!==JSON.stringify(item))throw Error("Conflicting ID: "+item.id+". Existing data was not overwritten.");
      if(!previous)items.set(item.id,item);
    }
    return [...items.values()];
  }
  return librarySchema.parse({version:1,templates:merge(current.templates,incoming.templates),blocks:merge(current.blocks,incoming.blocks)});
}
