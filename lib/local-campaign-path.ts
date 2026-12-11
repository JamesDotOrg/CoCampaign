import os from "node:os";
import path from "node:path";
export function localCampaignBasePath():string {
  const configured=process.env.COCAMPAIGN_CAMPAIGNS_DIR?.trim();
  return configured?path.resolve(configured):path.join(os.homedir(),"Campaigns");
}
