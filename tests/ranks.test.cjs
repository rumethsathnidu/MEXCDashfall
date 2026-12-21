const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {DatabaseSync}=require('node:sqlite');

function signed(id,age=0){
  const params=new URLSearchParams({auth_date:Math.floor(Date.now()/1000)-age,user:JSON.stringify({id,first_name:'Player '+id})});
  const secret=createHmac('sha256','WebAppData').update('test').digest();
  params.set('hash',createHmac('sha256',secret).update([...params].map(x=>x.join('=')).join('\n')).digest('hex'));
  return params.toString();
}

async function setup(t){
  const {onRequest}=await import('../functions/api/ranks.js');
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(require.resolve('../migrations/0001_rankings.sql'),'utf8'));
  const DB={
    prepare(sql){
      const stmt=db.prepare(sql);
      return {bind(...values){
        return {
          first:()=>stmt.get(...values),
          run:()=>({meta:stmt.run(...values)}),
          execute:()=>stmt.columns().length?{results:stmt.all(...values)}:{meta:stmt.run(...values)}
        };
      }};
    },
    batch:queries=>queries.map(q=>q.execute())
  };
  async function api(id,action,params={},status=200){
    const request=new Request('https://example.org/api/ranks',{method:'POST',
      headers:{'content-type':'application/json'},body:JSON.stringify({initData:signed(id),action,...params})});
    const response=await onRequest({request,env:{DB,BOT_TOKEN:'test'}});
    const data=await response.json();
    assert.equal(response.status,status,JSON.stringify(data));
    return data;
  }
  return {api,db};
}

test('authentication, country lock, run limits and single-use tickets',async t=>{
  const {api}=await setup(t);
  await api(1,'board',{initData:signed(2).replace('Player+2','Player+1')},401);
  await api(1,'board',{initData:signed(1,90000)},401);
  await api(1,'start',{},403);
  await api(1,'join',{country:'XX'},400);
  await api(1,'join',{country:'BD'});
  assert.equal((await api(1,'join',{country:'PK'})).country,'BD');
  const {ticket}=await api(1,'start');
  await api(2,'finish',{ticket,metres:12,coins:1},409);
  await api(1,'finish',{ticket,metres:5000,coins:1},400);
  await api(1,'finish',{ticket,metres:10,coins:500},400);
  await api(1,'finish',{ticket,metres:10,coins:1});
  await api(1,'finish',{ticket,metres:10,coins:1},409);
});

test('best runs, regional rank, UTC boards, ties and top 100 cutoff',async t=>{
  const {api,db}=await setup(t);
  async function score(id,metres,coins){
    const {ticket}=await api(id,'start');
    await api(id,'finish',{ticket,metres,coins});
  }
  for(const id of [1,2,3])await api(id,'join',{country:id===1?'LK':'PK'});
  await score(1,20,6);
  await score(2,20,5);
  await score(2,18,7);
  await score(3,10,8);
  for(const period of ['day','week','all']){
    const {rows,me}=await api(2,'board',{period});
    assert.deepEqual(me,{rank:2,metres:20,coins:5});
    assert.deepEqual(rows.map(x=>x.mine),[0,1,0]);
    assert.equal((await api(2,'board',{period,country:'PK'})).me.rank,1);
    assert.equal((await api(2,'board',{period,country:'LK'})).me,null);
  }
  await score(2,20,6);
  db.exec("UPDATE scores SET achieved=1; UPDATE scores SET period='old'||period WHERE period!='all' AND player='2'");
  assert.equal((await api(2,'board')).me.rank,2);
  assert.equal((await api(2,'board',{period:'day'})).me,null);
  for(let id=4;id<=105;id++){
    db.prepare("INSERT INTO players(id,name,country) VALUES(?,?,'LK')").run(String(id),'Runner');
    db.prepare("INSERT INTO scores VALUES('all',?,'LK',50,0,1)").run(String(id));
  }
  const {rows,me}=await api(2,'board');
  assert.equal(rows.length,100);
  assert.equal(me.rank,104);
});

test('Telegram UI joins, submits and renders the verified personal rank',async t=>{
  const vm=require('node:vm');
  const {api}=await setup(t);
  const elements={};
  const createElement=()=>({
    value:'',children:[],append(child){this.children.push(child)},
    replaceChildren(...children){this.children=children},
    showModal(){this.open=true},close(){this.open=false;this.onclose()}
  });
  const document={createElement,getElementById:id=>elements[id]??=createElement()};
  const window={Telegram:{WebApp:{initData:signed(1),initDataUnsafe:{user:{id:1}}}}};
  const fetch=async(url,options)=>{
    assert.equal(url,'/api/ranks');
    const body=JSON.parse(options.body);
    return Response.json(await api(1,body.action,body));
  };
  const context=vm.createContext({window,document,fetch,setTimeout,clearTimeout,AbortController});
  vm.runInContext(readFileSync(require.resolve('../public/ranks.js'),'utf8'),context);
  const ui=window.dashRanks;
  elements.period.value='all';
  ui.mode('title');
  ui.init();
  async function waitFor(predicate){
    for(let n=0;n<100;n++){
      if(predicate())return;
      await new Promise(resolve=>setTimeout(resolve,2));
    }
    assert.fail(elements.standing?.textContent);
  }
  await waitFor(()=>elements.joinPanel);
  assert(ui.open);
  assert.equal(elements.joinPanel.hidden,false);
  elements.team.value='PK';
  elements.team.onchange();
  elements.join.onclick();
  assert.equal(elements.team.disabled,true);
  elements.team.value='LK';
  await waitFor(()=>elements.joinPanel.hidden);
  assert.equal((await api(1,'board')).country,'PK');
  assert.equal(elements.team.disabled,false);
  assert(elements.joinPanel.hidden);
  ui.close();
  ui.start();
  ui.mode('over');
  ui.finish(20,5);
  elements.results.onclick();
  await waitFor(()=>elements.entries.children.length);
  assert.match(elements.standing.textContent,/#1 · 20 m · 5 coins/);
  assert.equal(elements.entries.children[0].className,'entry mine');
  elements.scope.value='LK';
  await elements.scope.onchange();
  assert.equal(elements.entries.children.length,0);
});

test('Worker routes the leaderboard separately from static game assets',async()=>{
  const {default:worker}=await import('../worker.js');
  const env={ASSETS:{fetch:req=>new Response(new URL(req.url).pathname)}};
  const get=path=>worker.fetch(new Request('https://game.example'+path),env);
  assert.equal(await (await get('/')).text(),'/');
  assert.equal(await (await get('/game.js')).text(),'/game.js');
  assert.equal((await get('/api/ranks')).status,405);
  assert.equal((await get('/api/unknown')).status,404);
  const post=new Request('https://game.example/api/ranks',{method:'POST'});
  assert.equal((await worker.fetch(post,env)).status,503);
});

test('invalid JSON and oversized streams are rejected before database access',async()=>{
  const {onRequest}=await import('../functions/api/ranks.js');
  for(const [raw,status] of [['{',400],['x'.repeat(12001),413]]){
    const request=new Request('https://game.example/api/ranks',{method:'POST',body:raw,
      headers:{'Content-Type':'application/json'}});
    assert.equal(request.headers.get('Content-Length'),null);
    const response=await onRequest({request,env:{DB:{},BOT_TOKEN:'test'}});
    assert.equal(response.status,status);
    assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
});
test('rank order matches the visible board with mixed regions and exact ties',async t=>{
  const {db,api}=await setup(t);
  const regions=['LK','PK','BD'];
  const add=db.prepare("INSERT INTO players(id,name,country) VALUES(?,?,?)");
  const record=db.prepare("INSERT INTO scores VALUES('all',?,?,?,?,?)");
  for(let i=1;i<=96;i++){
    const region=regions[i%3];
    add.run(String(i),'Test '+i,region);
    record.run(String(i),region,i%5,i%4,i%2);
  }
  for(const country of ['',...regions]){
    for(const id of [1,2,3,30,52,75,96]){
      const {rows,me}=await api(id,'board',{country});
      assert.equal(me?.rank??0,1+rows.findIndex(r=>r.mine));
    }
  }
});
