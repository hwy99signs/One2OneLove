// Pure draft scoring calculator: no entry acceptance, ranking or award execution.
export const RUBRIC=Object.freeze({reflection:200,creativity:150,consistency:80,yearReview:50});
export function calculateDraftScore(verifiedWeeks,judgeScores){
 if(!Array.isArray(verifiedWeeks)||verifiedWeeks.length>52||verifiedWeeks.some(w=>!Number.isInteger(w)||w<1||w>52)||new Set(verifiedWeeks).size!==verifiedWeeks.length)throw new RangeError('Invalid verified weeks');
 if(!judgeScores||typeof judgeScores!=='object'||Array.isArray(judgeScores)||Object.keys(judgeScores).length!==4)throw new TypeError('Four judging categories required');
 const breakdown={completedDates:verifiedWeeks.length*10};
 for(const [key,max] of Object.entries(RUBRIC)){
  const value=judgeScores[key];
  if(!Number.isInteger(value)||value<0||value>max)throw new RangeError('Invalid '+key+' score');
  breakdown[key]=value;
 }
 return {breakdown,total:Object.values(breakdown).reduce((a,b)=>a+b,0),maximum:1000,draft:true};
}
