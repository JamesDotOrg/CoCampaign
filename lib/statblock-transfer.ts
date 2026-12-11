import { parse,stringify } from "yaml";
import { librarySchema,type Library } from "./statblocks";
function quote(s:string){return '"'+s.replace(/"/g,'""')+'"';}
export function libraryToCSV(library:Library):string {
  const rows=[["kind","id","name","payload"],...library.templates.map(t=>["template",t.id,t.name,JSON.stringify(t)]),...library.blocks.map(b=>["statblock",b.id,b.name,JSON.stringify(b)])];
  return rows.map(row=>row.map((v,i)=>quote((i===1||i===2)&&/^[=+@\-\t\r\n]/.test(v)?"'"+v:v)).join(",")).join("\r\n")+"\r\n";
}
export function csvRows(text:string):string[][] {
  const rows:string[][]=[];let row:string[]=[],field="",quoted=false,closed=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
    if(c==='"'&&!field&&!closed){quoted=true;continue;}
    if(c===","){row.push(field);field="";closed=false;continue;}
    if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(field);rows.push(row);row=[];field="";closed=false;continue;}
    if(closed||c==='"')throw Error("Invalid CSV quoting.");
    field+=c;
  }
  if(quoted)throw Error("Unclosed CSV quote.");
  if(field||row.length||closed){row.push(field);rows.push(row);}
  return rows;
}
export function decodeLibrary(text:string,format:"json"|"yaml"|"csv"):Library {
  if(text.length>4000000)throw Error("Library exceeds 4 MB.");
  if(format==="json")return librarySchema.parse(JSON.parse(text));
  if(format==="yaml")return librarySchema.parse(parse(text,{maxAliasCount:0}));
  const rows=csvRows(text.replace(/^\uFEFF/,""));
  if(rows.shift()?.join(",")!=="kind,id,name,payload")throw Error("Use the CoCampaign CSV export format.");
  const templates:unknown[]=[],blocks:unknown[]=[];
  for(const row of rows){if(row.length===1&&!row[0])continue;if(row.length!==4)throw Error("Invalid CSV record.");const [kind,id,,payload]=row;const value=JSON.parse(payload);if(value?.id!==id&&"'"+value?.id!==id)throw Error("CSV ID mismatch.");if(kind==="template")templates.push(value);else if(kind==="statblock")blocks.push(value);else throw Error("Unknown CSV record kind.");}
  return librarySchema.parse({version:1,templates,blocks});
}
export function encodeLibrary(library:Library,format:"json"|"yaml"|"csv"):string {
  if(format==="csv")return libraryToCSV(library);
  if(format==="yaml")return stringify(library);
  return JSON.stringify(library,null,2);
}
