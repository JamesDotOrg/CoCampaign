import { describe,it,expect } from "vitest";
import { librarySchema,starterLibrary,mergeLibraries,displayValue,type Statblock,type Field } from "@/lib/statblocks";
describe("statblock library",()=>{
  it("provides valid portable starter templates",()=>expect(librarySchema.safeParse(starterLibrary()).success).toBe(true));
  it("rejects duplicate template IDs",()=>{const l=starterLibrary();l.templates.push(l.templates[0]);expect(librarySchema.safeParse(l).success).toBe(false);});
  it("rejects blocks with invalid templates and field values",()=>{const l=starterLibrary();const b:Statblock={id:"test",templateId:"missing",name:"Guard",pageSlugs:[],values:{},notes:""};l.blocks.push(b);expect(librarySchema.safeParse(l).success).toBe(false);b.templateId="generic-npc";b.values={health:"not numeric"};expect(librarySchema.safeParse(l).success).toBe(false);b.values={health:10};expect(librarySchema.safeParse(l).success).toBe(true);});
  it("calculates sums without evaluating user code",()=>{const f:Field={id:"total",label:"Total",kind:"sum",section:"",options:[],sources:["a","b"]};const b:Statblock={id:"test",templateId:"t",name:"Test",pageSlugs:[],notes:"",values:{a:2,b:3}};expect(displayValue(f,b)).toBe("5");});
});

describe("package transfer",()=>{
  it("can import into a fresh campaign without duplicating built-in templates",()=>{const current=starterLibrary();const incoming=starterLibrary();incoming.blocks.push({id:"guard",templateId:"generic-npc",name:"Guard",pageSlugs:["guard","city"],values:{health:10},notes:""});const merged=mergeLibraries(current,incoming);expect(merged.templates).toHaveLength(current.templates.length);expect(merged.blocks).toHaveLength(1);});
  it("rejects conflicting template IDs",()=>{const current=starterLibrary();const incoming=starterLibrary();incoming.templates[0].name="Different";expect(()=>mergeLibraries(current,incoming)).toThrow("Conflicting ID");});
});

import { calculateFormula,validateFormula } from "@/lib/statblock-formula";
import { encodeLibrary,decodeLibrary } from "@/lib/statblock-transfer";
import { playerArticleLibrary,rollTemplateDice,rollDiceExpression } from "@/lib/statblocks";
describe("CoCampaign expanded statblocks",()=>{
  it("calculates arithmetic and rejects executable syntax",()=>{expect(calculateFormula("([body]+2)*3",()=>4)).toBe(18);expect(()=>calculateFormula("alert(1)",()=>0)).toThrow();expect(()=>validateFormula("[private]",new Set(["body"]))).toThrow();});
  it("does not expose GM fields, dependent formulas, notes or other links",()=>{const l=starterLibrary();const t=l.templates[0];t.fields[0].visibility="players";t.fields[1].visibility="gm";t.fields.push({id:"derived",label:"Derived",kind:"formula",section:"",options:[],sources:[],formula:"[health]+1",visibility:"players"});l.blocks.push({id:"guard",templateId:t.id,name:"Guard",visibility:"players",pageSlugs:["city","secret"],values:{health:10,role:"Guard"},notes:"Secret"});l.blocks.push({id:"hidden",templateId:t.id,name:"Hidden",pageSlugs:["city"],values:{},notes:"Hidden"});const safe=playerArticleLibrary(l,"city");expect(safe.blocks).toHaveLength(1);expect(safe.blocks[0].notes).toBe("");expect(safe.blocks[0].pageSlugs).toEqual(["city"]);expect(safe.blocks[0].values).toEqual({role:"Guard"});expect(safe.templates[0].fields.some(f=>f.id==="derived"||f.id==="health")).toBe(false);expect(librarySchema.safeParse(safe).success).toBe(true);});
  it("round trips JSON YAML and CSV",()=>{const l=starterLibrary();l.blocks.push({id:"guard",templateId:l.templates[0].id,name:'Guard, "Red"',pageSlugs:[],values:{role:"one\ntwo"},notes:"notes"});for(const format of ["json","yaml","csv"] as const)expect(decodeLibrary(encodeLibrary(l,format),format)).toEqual(l);});
  it("counts dice pool hits",()=>{expect(rollTemplateDice({mode:"pool",sides:6,count:3,target:5},()=>.9).total).toBe(3);});
});

it("rolls ordinary dice expressions with modifiers",()=>{expect(rollDiceExpression("2d6 + 3",()=>0)).toBe("[1, 1] +3 = 5");expect(()=>rollDiceExpression("0d6")).toThrow();});
