// Run from any directory with Node.js. No build step is needed for Cloudflare.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,'public',f),'utf8');
const png=n=>'data:image/png;base64,'+fs.readFileSync(path.join(root,'public','assets',n+'.png')).toString('base64');
const data=Object.fromEntries(['day','night','vik','items','enemies','strikes','boosts'].map(n=>[n,png(n)]));
const html=read('index.html')
 .replace('assets/background-music.mp3',()=> 'data:audio/mpeg;base64,'+fs.readFileSync(path.join(root,'public/assets/background-music.mp3')).toString('base64'))
 .replace('assets/icon.png',png('icon'))
 .replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+read('game.css')+'</style>')
 .replace(/<script src="https:\/\/telegram.org[^"]+"><\/script>/,'')
 .replace('<script src="engine.js"></script>',()=>'<script>window.VIK_IMAGES='+JSON.stringify(data)+'</script>\n<script>'+read('engine.js')+'</script>')
 .replace(/<dialog id="board"[\s\S]*?<script src="ranks.js"><\/script>/,'')
 .replace('<script src="game.js"></script>',()=>'<script>'+read('game.js')+'</script>');
fs.writeFileSync(path.join(root,'MEXC-Dashfall.html'),html);
