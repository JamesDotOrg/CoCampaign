import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canManageCampaign,getCampaign } from "@/lib/db";
import { readStatblocks,writeStatblocks } from "@/lib/statblock-storage";
import { librarySchema } from "@/lib/statblocks";
import { isConflictError } from "@/lib/storage";
import { z } from "zod";

export const dynamic="force-dynamic";
const inputSchema=z.object({library:librarySchema,revision:z.string().nullable()});
type Context={params:Promise<{id:string}>};
async function guard(ctx:Context){
  const user=await currentUser();
  if(!user||user.mustChangePassword) return {ok:false,error:NextResponse.json({error:"Sign in and change your password first."},{status:401})} as const;
  const campaign=getCampaign(user.id,Number((await ctx.params).id));
  if(!campaign||!canManageCampaign(user.id,campaign.id)) return {ok:false,error:NextResponse.json({error:"Campaign not found or access denied."},{status:404})} as const;
  return {ok:true,user,campaign} as const;
}
export async function GET(_req:Request,ctx:Context){
  const g=await guard(ctx);if(!g.ok) return g.error;
  try{return NextResponse.json(await readStatblocks(g.campaign,g.user.githubToken));}
  catch(e){console.error("Statblock read",e);return NextResponse.json({error:"Could not load library. Check storage and file validity."},{status:500});}
}
export async function PUT(req:Request,ctx:Context){
  const g=await guard(ctx);if(!g.ok) return g.error;
  let raw:unknown;
  try{const body=await req.text();if(body.length>4000000)return NextResponse.json({error:"Library exceeds size limit."},{status:413});raw=JSON.parse(body);}
  catch{return NextResponse.json({error:"Invalid JSON."},{status:400});}
  const parsed=inputSchema.safeParse(raw);
  if(!parsed.success)return NextResponse.json({error:parsed.error.issues.slice(0,5).map(i=>i.message).join("; ")},{status:400});
  try{return NextResponse.json(await writeStatblocks(g.campaign,parsed.data.library,parsed.data.revision,g.user.githubToken));}
  catch(e){if(isConflictError(e))return NextResponse.json({error:"Library changed. Export your draft and reload."},{status:409});console.error("Statblock write",e);return NextResponse.json({error:"Could not save library."},{status:500});}
}
