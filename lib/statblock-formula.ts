// Arithmetic only: no eval, globals or executable code.
export function formulaReferences(expression:string):string[] {
  return Array.from(new Set(Array.from(expression.matchAll(/\[([a-zA-Z0-9-]{1,80})\]/g),m=>m[1])));
}
export function calculateFormula(expression:string,lookup:(id:string)=>number):number {
  if(!expression.trim()||expression.length>500)throw Error("Formula must contain 1–500 characters.");
  const input=(expression.match(/\[[a-zA-Z0-9-]{1,80}\]|\d+(?:\.\d+)?|[()+*/%-]|\s+|./g)||[]).filter(t=>t.trim());
  let i=0;
  const peek=()=>input[i];
  function atom():number {
    const token=input[i++];
    if(token==="+"||token==="-"){const n=atom();return token==="-"?-n:n;}
    if(token==="("){const n=expr();if(input[i++]!==")")throw Error("Missing closing parenthesis.");return n;}
    if(/^\d+(?:\.\d+)?$/.test(token||""))return Number(token);
    if(/^\[[a-zA-Z0-9-]{1,80}\]$/.test(token||""))return lookup(token.slice(1,-1));
    throw Error("Invalid formula token.");
  }
  function term():number {
    let n=atom();
    while(["*","/","%"].includes(peek())){const op=input[i++];const v=atom();n=op==="*"?n*v:op==="/"?n/v:n%v;}
    return n;
  }
  function expr():number {let n=term();while(peek()==="+"||peek()==="-"){const op=input[i++];const v=term();n=op==="+"?n+v:n-v;}return n;}
  const result=expr();
  if(i!==input.length)throw Error("Unexpected formula token.");
  if(!Number.isFinite(result))throw Error("Formula has no finite result.");
  return result;
}
export function validateFormula(expression:string,allowed:Set<string>):void {
  for(const id of formulaReferences(expression))if(!allowed.has(id))throw Error("Formula must reference existing numeric fields: "+id);
  try{calculateFormula(expression,()=>1);}catch(e){if(!(e instanceof Error)||e.message!=="Formula has no finite result.")throw e;}
}
