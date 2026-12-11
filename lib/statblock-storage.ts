import { getStorageAdapter, isNotFoundError, StorageError } from "@/lib/storage";
import { librarySchema, starterLibrary, type Library } from "@/lib/statblocks";
import type { Campaign } from "@/lib/types";

export const STATBLOCK_PATH = "wiki/statblocks/library.json";
function adapter(campaign:Campaign, token?:string|null) {
  const storage=getStorageAdapter(campaign,token);
  if(!storage) throw new StorageError("No storage configured.",400);
  return storage;
}
export async function readStatblocks(campaign:Campaign, token?:string|null) {
  const storage=adapter(campaign,token);
  try {
    const file=await storage.getTextFile(STATBLOCK_PATH);
    return {library:librarySchema.parse(JSON.parse(file.text)),revision:file.sha};
  } catch(e) {
    if(isNotFoundError(e)) return {library:starterLibrary(),revision:null};
    throw e;
  }
}
// Serialize same-process writes, including initial creation of a local file.
const writes=new Map<number,Promise<unknown>>();
export async function writeStatblocks(campaign:Campaign,library:Library,revision:string|null,token?:string|null) {
  const prior=writes.get(campaign.id)??Promise.resolve();
  const job=prior.catch(()=>{}).then(async()=>{
    const current=await readStatblocks(campaign,token);
    if(current.revision!==revision) throw new StorageError("Library changed. Export your draft and reload before saving.",409);
    const checked=librarySchema.parse(library);
    const result=await adapter(campaign,token).putFile(STATBLOCK_PATH,JSON.stringify(checked,null,2)+"\n","CoCampaign: save statblock library",revision??undefined);
    return {library:checked,revision:result.sha};
  });
  writes.set(campaign.id,job);
  try{return await job;}finally{if(writes.get(campaign.id)===job) writes.delete(campaign.id);}
}
