import ApprovedCampaignLogo from './ApprovedCampaignLogo';
import atlas from './campaign-diverse-photo-atlas.webp?inline';
import './date-list-banner.css';

const scenes={solo:{progress:0,record:3,album:4,journal:1,'memory-book':2},couples:{progress:5,record:6,album:7,journal:8,'memory-book':9},membership:10,subscribe:11,library:6};
const labels={
 en:['Progress','Record experience','Photo album','Journal','Memory book'],
 es:['Progreso','Registrar experiencia','Álbum de fotos','Diario','Libro de recuerdos'],
 fr:['Progression','Noter une expérience','Album photo','Journal','Livre de souvenirs'],
 it:['Progressi','Registra esperienza','Album fotografico','Diario','Libro dei ricordi'],
 de:['Fortschritt','Erlebnis festhalten','Fotoalbum','Tagebuch','Erinnerungsbuch']
};
const views=['progress','record','album','journal','memory-book'];
export function CampaignBannerLogos({children}){
 return <div data-campaign-banner-branding className="campaign-banner-branding">
  <ApprovedCampaignLogo brand="one2onelove" header/>
  <div className="campaign-banner-title">{children}</div>
  <ApprovedCampaignLogo brand="mymatchiq" header/>
 </div>;
}
function Scene({index}){
 const x=(index%3)*512+5,y=Math.floor(index/3)*256+5;
 return <svg className="campaign-page-photo" viewBox={x+' '+y+' 502 246'} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><image href={atlas} width="1536" height="1024"/></svg>;
}
export default function CampaignPageBanner({section,view='progress',language='en',title,subtitle}){
 const solo=section==='solo-passport',passport=solo||section==='couple-passport';
 const scene=passport?scenes[solo?'solo':'couples'][view]??scenes[solo?'solo':'couples'].progress:scenes[section]??10;
 const label=passport?(labels[language]||labels.en)[Math.max(0,views.indexOf(view))]:subtitle;
 return <header data-campaign-page-banner={section} data-campaign-photo-scene={scene} className={'campaign-page-banner '+(solo?'campaign-page-banner-solo':'campaign-page-banner-couples')}>
  <Scene index={scene}/>
  <CampaignBannerLogos>
   <h1 data-campaign-section={section}>{title}</h1>
   <p>{label}</p>
  </CampaignBannerLogos>
 </header>;
}
