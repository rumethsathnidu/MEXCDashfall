const countries = ['LK','PK','BD'];
const encode = s => new TextEncoder().encode(s);
const algorithm = {name:'HMAC',hash:'SHA-256'};
const key = (data,usage) => crypto.subtle.importKey('raw',data,algorithm,false,[usage]);

async function authenticate(raw,token,now) {
  if(typeof raw !== 'string' || raw.length > 8192) return;
  const params = new URLSearchParams(raw);
  const hash = params.get('hash');
  const age = now/1000 - Number(params.get('auth_date'));
  if(!/^[a-f0-9]{64}$/.test(hash) || !(age >= -30 && age <= 86400)) return;
  params.delete('hash');
  params.sort();
  const data = Array.from(params,([k,v])=>k+'='+v).join('\n');
  const secret = await crypto.subtle.sign('HMAC',await key(encode('WebAppData'),'sign'),encode(token));
  const signature = Uint8Array.from(hash.match(/../g),hex=>parseInt(hex,16));
  if(!await crypto.subtle.verify('HMAC',await key(secret,'verify'),signature,encode(data))) return;
  let user;
  try { user=JSON.parse(params.get('user')); } catch { return; }
  if(!Number.isSafeInteger(user?.id) || user.id<=0) return;
  const name=typeof user.first_name==='string' ? user.first_name.trim() : '';
  return {id:String(user.id),name:Array.from(name || 'Runner').slice(0,28).join('')};
}

function periods(now) {
  const date = new Date(now);
  const day = date.toISOString().slice(0,10);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  return {day,week:'W'+date.toISOString().slice(0,10),all:'all'};
}

const reply = (data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message,status=400)=>reply({error:message},status);

async function board(db,id,body,now) {
  const {country='',period='all'} = body;
  if((country!=='' && !countries.includes(country)) || !['all','week','day'].includes(period)) return error('Invalid filter.');
  const filter = 's.period=?'+(country?' AND s.country=?':'');
  const args = [periods(now)[period]];
  if(country) args.push(country);
  // Separate ranges let SQLite seek into the existing ranking indexes.
  const sameBoard="s.period=me.period"+(country?" AND s.country=me.country":"");
  const countAhead=condition=>`(SELECT COUNT(*) FROM scores s WHERE ${sameBoard} AND ${condition})`;
  const [profile,top,personal] = await db.batch([
    db.prepare('SELECT country FROM players WHERE id=?').bind(id),
    db.prepare(`SELECT p.name,s.country,s.metres,s.coins,s.player=? AS mine
      FROM scores s JOIN players p ON p.id=s.player WHERE ${filter}
      ORDER BY s.metres DESC,s.coins DESC,s.achieved,s.player LIMIT 100`).bind(id,...args),
    db.prepare(`SELECT me.metres,me.coins,1
      + ${countAhead('s.metres>me.metres')}
      + ${countAhead('s.metres=me.metres AND s.coins>me.coins')}
      + ${countAhead('s.metres=me.metres AND s.coins=me.coins AND (s.achieved,s.player)<(me.achieved,me.player)')}
      AS rank FROM scores me WHERE me.period=? AND me.player=? ${country?'AND me.country=?':''}`)
      .bind(args[0],id,...args.slice(1))
  ]);
  return reply({country:profile.results[0]?.country || null,rows:top.results,me:personal.results[0] || null});
}

async function finish(db,id,body,now) {
  const {ticket,metres,coins} = body;
  if(typeof ticket!=='string' || !Number.isSafeInteger(metres) || metres<1 ||
     !Number.isSafeInteger(coins) || coins<0) return error('Invalid score.');
  const run = await db.prepare('SELECT started FROM players WHERE id=? AND ticket=?').bind(id,ticket).first();
  if(!run) return error('Run already submitted or replaced.',409);
  // Allow for request latency. Integrate the engine speed up to its cap.
  const seconds = (now-run.started)/1000 + 2;
  const ramp = Math.min(seconds,64/.62);
  const maxMetres = (140*ramp+.31*ramp*ramp+204*(seconds-ramp))/10;
  // Allow 18 coins per 35 m. Even a pair with a spare heart pays at most 22 over 51.2 m.
  if(seconds>7202 || metres>Math.ceil(maxMetres) || coins>35+18*Math.floor(metres/35))
    return error('Score outside game limits.');
  // Check the ticket again inside the transaction so only one finish can win.
  const writes = Object.values(periods(now)).map(period=>db.prepare(`
    INSERT INTO scores(period,player,country,metres,coins,achieved)
    SELECT ?,id,country,?,?,? FROM players WHERE id=? AND ticket=?
    ON CONFLICT(period,player) DO UPDATE SET
      metres=excluded.metres,coins=excluded.coins,achieved=excluded.achieved
    WHERE (excluded.metres,excluded.coins) > (scores.metres,scores.coins)
  `).bind(period,metres,coins,now,id,ticket));
  writes.push(db.prepare('UPDATE players SET ticket=NULL,started=NULL WHERE id=? AND ticket=?').bind(id,ticket));
  const result = await db.batch(writes);
  return result.at(-1).meta.changes ? reply({saved:true}) : error('Run already submitted or replaced.',409);
}

export async function onRequest({request,env}) {
  if(request.method!=='POST') return error('POST required.',405);
  if(!env.DB || !env.BOT_TOKEN) return error('Rankings are offline.',503);
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json' ||
     !request.body) return error('Invalid request.');
  // Streamed requests may omit Content-Length.
  const limit=12000;
  if(Number(request.headers.get('content-length'))>limit)return error('Request too large.',413);
  const reader=request.body.getReader();
  const decoder=new TextDecoder();
  let raw='',size=0,body;
  try {
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit){
        reader.cancel().catch(()=>{});
        return error('Request too large.',413);
      }
      raw+=decoder.decode(value,{stream:true});
    }
    body=JSON.parse(raw+decoder.decode());
  }catch{return error('Invalid request.')}
  const now = Date.now();
  const user = await authenticate(body?.initData,env.BOT_TOKEN,now);
  if(!user) return error('Reopen the game in Telegram to sign in.',401);
  const db = env.DB;
  const {id,name} = user;
  try {
    return await dispatch(db,id,name,body,now);
  }catch{
    return error('Rankings temporarily unavailable. Try again later.',503);
  }
}

async function dispatch(db,id,name,body,now){
  switch(body.action) {
    case 'board': return board(db,id,body,now);
    case 'join':
      if(!countries.includes(body.country)) return error('Choose a country.');
      await db.prepare('INSERT INTO players(id,name,country) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING')
        .bind(id,name,body.country).run();
      return board(db,id,{},now);
    case 'start': {
      const ticket = crypto.randomUUID();
      const result = await db.prepare('UPDATE players SET started=?,ticket=? WHERE id=?').bind(now,ticket,id).run();
      return result.meta.changes ? reply({ticket}) : error('Join the leaderboard first.',403);
    }
    case 'finish': return finish(db,id,body,now);
    default: return error('Unknown action.');
  }
}
