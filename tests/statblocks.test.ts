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
