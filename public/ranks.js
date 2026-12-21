'use strict';
(() => {
  const tg = window.Telegram?.WebApp;
  const $ = id => document.getElementById(id);
  const board = $('board');
  const flags = {LK:'🇱🇰',PK:'🇵🇰',BD:'🇧🇩'};
  // Only a local preference. The Worker derives identity from signed initData.
  const pref = 'vik.ranked.'+tg?.initDataUnsafe?.user?.id;
  let choice, mode, revision=0, current, pending=Promise.resolve(), joining=false;
  try { choice=localStorage.getItem(pref); } catch {}
  function choose(value) {
    choice=value;
    try { localStorage.setItem(pref,value); } catch {}
  }
  async function api(action,data={}) {
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    try {
      const response=await fetch('/api/ranks',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,...data,initData:tg.initData}),signal:controller.signal
      });
      const result=await response.json().catch(()=>null);
      if(!result)throw new Error('Rankings unavailable. Try again later.');
      if(!response.ok) throw new Error(result.error || 'Rankings unavailable.');
      return result;
    } finally { clearTimeout(timer); }
  }
  function show(data) {
    $('joinPanel').hidden=!!data.country;
    if(data.country) choose('yes');
    const me=data.me;
    $('standing').textContent=me ? 'You · #'+me.rank+' · '+me.metres+' m · '+me.coins+' coins'
      : !data.rows.length ? 'No scores yet. Be the first!' : 'No personal score on this board.';
    const rows=data.rows.map((row,i)=>{
      const line=document.createElement('div');
      line.className=row.mine?'entry mine':'entry';
      for(const [tag,value] of [['b','#'+(i+1)],['span',flags[row.country]+' '+row.name],
        ['em',row.metres+' m'],['strong',row.coins+' 🪙']]) {
        const cell=document.createElement(tag);
        cell.textContent=value;
        line.append(cell);
      }
      return line;
    });
    $('entries').replaceChildren(...rows);
    $('entries').scrollTop=0;
  }
  function backButton() {
    try {
      if(tg?.isVersionAtLeast('6.1') && mode==='title')
        board.open?tg.BackButton.show():tg.BackButton.hide();
    } catch {}
  }
  function lockJoin(busy){
    joining=busy;
    for(const id of ['team','scope','period','local'])$(id).disabled=busy;
    $('join').disabled=busy || !$('team').value;
  }
  async function load(join=false) {
    if(joining)return;
    const version=++revision;
    const country=$('team').value;
    const filters={period:$('period').value,country:$('scope').value};
    $('entries').replaceChildren();
    $('standing').textContent=join?'Joining…':'Loading rankings…';
    if(join)lockJoin(true);
    try {
      if(join){
        // Keep the submitted choice even if the dialog closes before D1 responds.
        const result=api('join',{country});
        pending=result.then(()=>choose('yes'),()=>{});
        const data=await result;
        if(board.open)show(data);
      }else{
        await pending;
        if(version!==revision)return;
        const data=await api('board',filters);
        if(version===revision)show(data);
      }
    } catch(e) {
      if(board.open && (join || version===revision)){
        $('standing').textContent=e.name==='AbortError' || e.name==='TypeError'
          ? 'Cannot reach rankings. Check your connection and try again.' : e.message;
      }
    } finally {
      if(join)lockJoin(false);
    }
  }
  function openBoard() {
    board.showModal();
    backButton();
    if(!tg?.initData){
      $('filters').hidden=true;
      $('standing').textContent='Open the game in Telegram to join and view rankings.';
      return;
    }
    load();
  }
  $('closeBoard').onclick=()=>board.close();
  board.onclose=()=>{revision++;backButton()};
  $('ranks').onclick=$('results').onclick=openBoard;
  $('scope').onchange=$('period').onchange=()=>load();
  $('team').onchange=()=>{$('join').disabled=joining || !$('team').value};
  $('join').onclick=()=>{
    $('scope').value='';
    $('period').value='all';
    load(true);
  };
  $('local').onclick=()=>{choose('local');board.close()};
  window.dashRanks={
    get open(){return board.open},
    close(){board.close()},
    init(){
      $('ranks').hidden=false;
      if(tg?.initData && !choice && board.showModal) openBoard();
    },
    mode(next){
      mode=next;
      $('results').hidden=next!=='over';
      $('results').textContent='🏆 Leaderboard';
    },
    start(){
      current=null;
      if(!tg?.initData || (!joining && choice!=='yes'))return;
      // Serialize retries/restarts so a new ticket cannot replace a pending finish.
      pending=pending.then(()=>choice==='yes'?api('start'):null).catch(()=>null);
      current=pending;
    },
    finish(metres,coins){
      const session=current;
      if(!session)return;
      $('results').textContent='Saving score…';
      pending=session.then(async data=>{
        if(!data)throw new Error();
        await api('finish',{ticket:data.ticket,metres,coins});
        if(current===session)$('results').textContent='🏆 Score saved · Leaderboard';
      }).catch(()=>{
        if(current===session)$('results').textContent='Local only · Leaderboard';
      });
    }
  };
})();
