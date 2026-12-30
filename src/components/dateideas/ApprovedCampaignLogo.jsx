import {useState} from 'react';
import one2oneloveCompact from './brand-masters/one2onelove-stacked.webp?inline';
import mymatchiqCompact from './brand-masters/mymatchiq-icon.webp?inline';

const assets={
 one2onelove:{horizontal:['one2onelove-horizontal.webp',2048,768],compact:one2oneloveCompact,alt:'One2OneLove — Love. Grow. Evolve. Together.'},
 mymatchiq:{horizontal:['mymatchiq-horizontal.webp',1774,887],compact:mymatchiqCompact,alt:'MyMatchIQ — Compatibility, Insights, Stronger Relationships'}
};
export default function ApprovedCampaignLogo({brand,compact=false,header=false}){
 const [fallback,setFallback]=useState(false);
 const item=assets[brand];
 if(!item)return null;
 const [name,width,height]=item.horizontal;
 const useCompact=compact||header||fallback;
 // The owner-approved compact originals are bundled as exact bytes, independent of static URL delivery.
 return <img data-approved-campaign-logo={brand} src={useCompact?item.compact:'/assets/approved-brand/'+name}
 width={useCompact?1254:width} height={useCompact?1254:height} alt={item.alt}
 className={header?'h-24 w-24 object-contain sm:h-32 sm:w-32':compact?'h-20 w-20 object-contain':fallback?'h-24 w-24 object-contain':'h-auto w-full max-w-[240px] object-contain'}
 onError={useCompact?undefined:()=>setFallback(true)}/>;
}
export function CampaignBrandStrip(){
 return <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl bg-white p-3 sm:gap-8"><ApprovedCampaignLogo brand="one2onelove"/><ApprovedCampaignLogo brand="mymatchiq"/></div>;
}
