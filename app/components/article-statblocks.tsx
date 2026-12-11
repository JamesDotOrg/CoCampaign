"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import type { Library } from "@/lib/statblocks";
import StatblockCard from "./statblock-card";

export default function ArticleStatblocks({campaignId,slug,mode="gm"}:{campaignId:number;slug:string;mode?:"gm"|"player"}){
  const key=campaignId+":"+slug+":"+mode;
  const [data,setData]=useState<{key:string;library:Library}|null>(null);
  useEffect(()=>{
    setData(null);
    const controller=new AbortController();
    const query=mode==="player"?"?mode=player&slug="+encodeURIComponent(slug):"";
    fetch("/api/campaigns/"+campaignId+"/statblocks"+query,{signal:controller.signal,cache:"no-store"})
      .then(r=>r.ok?r.json():null).then(d=>{if(!controller.signal.aborted&&d?.library)setData({key,library:d.library});}).catch(()=>{});
    return ()=>controller.abort();
  },[campaignId,slug,mode,key]);
  const library=data?.key===key?data.library:null;
  const blocks=library?.blocks.filter(b=>b.pageSlugs.includes(slug))||[];
  if(!library||!blocks.length)return null;
  return <section className="statblock-article"><h2>{mode==="gm"?"Linked statblocks":"Statblocks"}</h2>{mode==="gm"&&<Link href={"/campaigns/"+campaignId+"/statblocks"}>Manage statblocks</Link>}
    {blocks.map(b=>{const t=library.templates.find(t=>t.id===b.templateId);return t?<StatblockCard key={b.id} block={b} template={t}/>:null;})}
  </section>;
}
