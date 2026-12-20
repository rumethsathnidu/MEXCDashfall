'use strict';
(() => {
  const tg = window.Telegram?.WebApp;
  const $ = id => document.getElementById(id);
  const board = $('board');
  const flags = {LK:'🇱🇰',PK:'🇵🇰',BD:'🇧🇩'};
  // Only a local preference. The Worker derives identity from signed initData.
  const pref = 'vik.ranked.'+tg?.initDataUnsafe?.user?.id;
  let choice, mode, revision=0, current, pending=Promise.resolve();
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
      const result=await response.json();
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
  async function load(join=false) {
    const version=++revision;
    $('entries').replaceChildren();
    $('standing').textContent='Loading rankings…';
    $('join').disabled=true;
    $('scope').disabled=$('period').disabled=$('local').disabled=join;
    try {
      await pending;
      const data=join ? await api('join',{country:$('team').value})
        : await api('board',{period:$('period').value,country:$('scope').value});
      if(version===revision)show(data);
    } catch(e) {
      if(version===revision)$('standing').textContent=e.message || 'Rankings unavailable.';
    } finally {
      if(version===revision){
        $('scope').disabled=$('period').disabled=$('local').disabled=false;
        $('join').disabled=!$('team').value;
      }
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
  $('team').onchange=()=>{$('join').disabled=!$('team').value};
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
      if(tg?.initData && !choice) openBoard();
    },
    mode(next){
      mode=next;
      $('results').hidden=next!=='over';
      $('results').textContent='🏆 Leaderboard';
    },
    start(){
      current=null;
      if(!tg?.initData || choice!=='yes')return;
      // Serialize retries/restarts so a new ticket cannot replace a pending finish.
      pending=pending.then(()=>api('start')).catch(()=>null);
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
