import {useState} from 'react';
const assets={
 one2onelove:{horizontal:['one2onelove-horizontal.webp',2048,768],compact:['one2onelove-stacked.webp',1254,1254],alt:'One2OneLove — Love. Grow. Evolve. Together.'},
 mymatchiq:{horizontal:['mymatchiq-horizontal.webp',1774,887],compact:['mymatchiq-icon.webp',1254,1254],alt:'MyMatchIQ — Compatibility, Insights, Stronger Relationships'}
};
export default function ApprovedCampaignLogo({brand,compact=false}){
 const [failed,setFailed]=useState(false);
 const item=assets[brand];
 if(!item)return null;
 const [name,width,height]=item[compact?'compact':'horizontal'];
 // Never replace an unavailable master with a generated or legacy logo.
 return failed?<span className="text-sm font-semibold text-slate-700">{brand==='one2onelove'?'One2OneLove':'MyMatchIQ'}</span>:<img src={'/assets/approved-brand/'+name} width={width} height={height} alt={compact&&brand==='mymatchiq'?'MyMatchIQ':item.alt} className={compact?'h-20 w-20 object-contain':'h-auto w-full max-w-[240px] object-contain'} onError={()=>setFailed(true)}/>;
}
export function CampaignBrandStrip(){
 return <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl bg-white p-3 sm:gap-8"><ApprovedCampaignLogo brand="one2onelove"/><ApprovedCampaignLogo brand="mymatchiq"/></div>;
}
