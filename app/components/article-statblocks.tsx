"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import type { Library } from "@/lib/statblocks";
import StatblockCard from "./statblock-card";

export default function ArticleStatblocks({campaignId,slug}:{campaignId:number;slug:string}){
  const [library,setLibrary]=useState<Library|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/campaigns/"+campaignId+"/statblocks",{signal:controller.signal,cache:"no-store"})
      .then(r=>r.ok?r.json():null).then(d=>{if(!controller.signal.aborted)setLibrary(d?.library??null);}).catch(()=>{});
    return ()=>controller.abort();
  },[campaignId]);
  const blocks=library?.blocks.filter(b=>b.pageSlugs.includes(slug))||[];
  if(!library||!blocks.length)return null;
  return <section className="statblock-article"><h2>GM statblocks</h2><Link href={"/campaigns/"+campaignId+"/statblocks"}>Manage statblocks</Link>
    {blocks.map(b=>{const t=library.templates.find(t=>t.id===b.templateId);return t?<StatblockCard key={b.id} block={b} template={t}/>:null;})}
  </section>;
}
