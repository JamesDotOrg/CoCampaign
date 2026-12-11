import { describe,it,expect } from "vitest";
import { librarySchema,starterLibrary,displayValue,type Statblock,type Field } from "@/lib/statblocks";
describe("statblock library",()=>{
  it("provides valid portable starter templates",()=>expect(librarySchema.safeParse(starterLibrary()).success).toBe(true));
  it("rejects duplicate template IDs",()=>{const l=starterLibrary();l.templates.push(l.templates[0]);expect(librarySchema.safeParse(l).success).toBe(false);});
  it("rejects blocks with invalid templates and field values",()=>{const l=starterLibrary();const b:Statblock={id:"test",templateId:"missing",name:"Guard",pageSlug:"",values:{},notes:""};l.blocks.push(b);expect(librarySchema.safeParse(l).success).toBe(false);b.templateId="generic-npc";b.values={health:"not numeric"};expect(librarySchema.safeParse(l).success).toBe(false);b.values={health:10};expect(librarySchema.safeParse(l).success).toBe(true);});
  it("calculates sums without evaluating user code",()=>{const f:Field={id:"total",label:"Total",kind:"sum",section:"",options:[],sources:["a","b"]};const b:Statblock={id:"test",templateId:"t",name:"Test",pageSlug:"",notes:"",values:{a:2,b:3}};expect(displayValue(f,b)).toBe("5");});
});
