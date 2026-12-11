import { z } from "zod";
import { calculateFormula, formulaReferences, validateFormula } from "./statblock-formula";

const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const key = id.refine(x => !["constructor","prototype","__proto__"].includes(x));
const field = z.object({
  id: key, label: z.string().trim().min(1).max(100),
  kind: z.enum(["text","number","longtext","boolean","select","sum","formula"]),
  section: z.string().max(100).default(""),
  options: z.array(z.string().min(1).max(100)).max(50).default([]),
  sources: z.array(key).max(50).default([]),
  formula: z.string().max(500).optional(),
  visibility: z.enum(["gm","players"]).optional(),
  span: z.number().int().min(1).max(4).optional()
});
const template = z.object({
  id, name: z.string().trim().min(1).max(120), system: z.string().max(100),
  columns: z.number().int().min(1).max(4),
  fields: z.array(field).max(100),
  appearance: z.object({accent:z.string().regex(/^#[0-9a-fA-F]{6}$/),density:z.enum(["comfortable","compact"]),style:z.enum(["plain","framed","parchment"])}).optional(),
  dice: z.object({mode:z.enum(["total","pool"]),sides:z.number().int().min(2).max(1000),count:z.number().int().min(1).max(100),target:z.number().int().min(1).max(1000)}).optional()
});
const value = z.union([z.string().max(20000),z.number().finite(),z.boolean()]);
const block = z.object({
  id, templateId: id, name: z.string().trim().min(1).max(120),
  pageSlugs: z.array(z.string().min(1).max(200)).max(100).default([]),
  values: z.record(key,value), notes: z.string().max(20000).default(""),
  visibility: z.enum(["gm","players"]).optional(),
  tags: z.array(z.string().trim().min(1).max(50)).max(30).optional()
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
    if(t.dice?.mode==="pool" && t.dice.target>t.dice.sides)problem("Dice pool target cannot exceed die sides.");
    for(const f of t.fields){
      if(f.kind==="formula"){try{validateFormula(f.formula||"",new Set(t.fields.filter(n=>n.kind==="number").map(n=>n.id)));}catch(e){problem(e instanceof Error?e.message:"Invalid formula.");}}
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
      if(!f || (f.kind==="sum"||f.kind==="formula") || (f.kind==="number" ? typeof v!=="number" : f.kind==="boolean" ? typeof v!=="boolean" : typeof v!=="string") || (f?.kind==="select" && v!=="" && !f.options.includes(String(v)))) problem("Invalid value for "+b.name+": "+k);
    }
  }
});
export type Library = z.infer<typeof librarySchema>;
export type Template = Library["templates"][number];
export type Field = Template["fields"][number];
export type Statblock = Library["blocks"][number];
export function displayValue(f:Field,b:Statblock):string {
  if(f.kind==="formula"){try{return String(calculateFormula(f.formula||"",id=>typeof b.values[id]==="number"?Number(b.values[id]):0));}catch{return "—";}}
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

/** Only explicitly shared records, safe fields and current article link. */
export function playerArticleLibrary(library:Library,slug:string):Library {
  const blocks=library.blocks.filter(b=>b.visibility==="players"&&b.pageSlugs.includes(slug));
  const templates=library.templates.filter(t=>blocks.some(b=>b.templateId===t.id)).map(t=>{
    const visible=new Set(t.fields.filter(f=>f.visibility==="players"&&f.kind==="number").map(f=>f.id));
    const fields=t.fields.filter(f=>f.visibility==="players"&&(f.kind!=="sum"||f.sources.every(id=>visible.has(id)))&&(f.kind!=="formula"||formulaReferences(f.formula||"").every(id=>visible.has(id))));
    return {id:t.id,name:t.name,system:t.system,columns:t.columns,appearance:t.appearance,fields:fields.map(f=>({id:f.id,label:f.label,kind:f.kind,section:f.section,span:f.span,visibility:f.visibility,options:f.kind==="select"?f.options:[],sources:f.kind==="sum"?f.sources:[],formula:f.kind==="formula"?f.formula:undefined}))};
  });
  return {version:1,templates,blocks:blocks.map(b=>{
    const fields=templates.find(t=>t.id===b.templateId)?.fields||[];
    const allowed=new Set(fields.map(f=>f.id));
    return {id:b.id,templateId:b.templateId,name:b.name,pageSlugs:[slug],visibility:"players",notes:"",values:Object.fromEntries(Object.entries(b.values).filter(([id])=>allowed.has(id)))};
  })};
}
export function rollTemplateDice(dice:NonNullable<Template["dice"]>,random:()=>number=Math.random){
  const rolls=Array.from({length:Math.max(1,Math.min(100,Math.trunc(dice.count)))},()=>1+Math.floor(random()*Math.max(2,Math.min(1000,Math.trunc(dice.sides)))));
  return {rolls,total:dice.mode==="pool"?rolls.filter(n=>n>=dice.target).length:rolls.reduce((a,b)=>a+b,0),label:dice.mode==="pool"?"hits":"total"};
}

export function rollDiceExpression(expression:string,random:()=>number=Math.random):string {
  const m=/^(\d{1,2})d(\d{1,4})([+-]\d{1,5})?$/.exec(expression.replace(/\s/g,"").toLowerCase());
  if(!m||Number(m[1])<1||Number(m[2])<2)throw Error("Use an expression such as 2d6+3.");
  const rolls=Array.from({length:Number(m[1])},()=>1+Math.floor(random()*Number(m[2])));
  const modifier=Number(m[3]||0);
  return "["+rolls.join(", ")+"] "+(modifier>=0?"+":"")+modifier+" = "+(rolls.reduce((a,b)=>a+b,0)+modifier);
}
