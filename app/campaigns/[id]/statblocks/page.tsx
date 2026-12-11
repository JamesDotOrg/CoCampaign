import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getCampaign,canManageCampaign } from "@/lib/db";
import { loadCampaignTheme } from "@/lib/public-site";
import { themeToCssVars } from "@/lib/theme";
import StatblockClient from "./statblock-client";

export default async function StatblocksPage({params}:{params:Promise<{id:string}>}){
  const user=await currentUser();
  if(!user)redirect("/login");
  if(user.mustChangePassword)redirect("/change-password");
  const campaign=getCampaign(user.id,Number((await params).id));
  if(!campaign||!canManageCampaign(user.id,campaign.id))redirect("/dashboard");
  const theme=await loadCampaignTheme(campaign,user.githubToken);
  return <main className="app-shell" data-theme={theme.preset||undefined} style={themeToCssVars(theme) as CSSProperties}>
    <header className="topbar"><div><Link href={"/campaigns/"+campaign.id} className="quiet-link">{campaign.name}</Link><h1>Statblocks</h1><p className="muted">Reusable game statistics, custom templates and controlled sharing.</p></div></header>
    <StatblockClient campaignId={campaign.id}/>
  </main>;
}
