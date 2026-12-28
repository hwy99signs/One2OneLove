import { Client } from 'pg';

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
const query = 'SELECT week, title, content, published_at FROM public.bonus_dates_2027_public ORDER BY week';

export function createHandler(makeClient = (connectionString) => new Client({connectionString, connectionTimeoutMillis: 5000, query_timeout: 5000})) {
  return async function fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (request.method !== 'GET') return json({error:'Prelaunch writes disabled'}, 405);
    if (path !== '/health' && path !== '/api/bonus-dates-2027') return json({error:'Not found'}, 404);
    if (!env.BONUS_DB?.connectionString) return json({error:'Campaign temporarily unavailable'}, 503);
    let db;
    try {
      db = makeClient(env.BONUS_DB.connectionString);
      await db.connect();
      const result = await db.query(query);
      const ideas = result.rows.map(({week,title,content,published_at}) => ({
        week:Number(week),title,content:{
          summary: typeof content?.summary === 'string' ? content.summary : '',
          duration: typeof content?.duration === 'string' ? content.duration : '',
          budget: typeof content?.budget === 'string' ? content.budget : '',
          steps: Array.isArray(content?.steps) ? content.steps.filter(x=>typeof x==='string') : [],
          conversation: Array.isArray(content?.conversation) ? content.conversation.filter(x=>typeof x==='string') : [],
          affordableAlternative: typeof content?.affordableAlternative === 'string' ? content.affordableAlternative : '',
        },publishedAt:published_at
      }));
      if (path === '/health') return json({environment:'prelaunch',outbound:false,database:'connected',released:ideas.length,ready:true});
      return json({ok:true,total:52,released:ideas.length,ideas});
    } catch {
      return json({error:'Campaign temporarily unavailable'},503);
    } finally {
      if (db) await db.end().catch(()=>{});
    }
  };
}
export default { fetch: createHandler() };
