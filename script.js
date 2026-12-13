'use strict';

// データは songs.js に集約。並べ替えで元の配列を変更しない。
const root = document.getElementById('catalog');
const $ = id => document.getElementById(id);
const escapeText = value => String(value ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ja')
  .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/\s+/g, '');
const dateText = d => d ? d.replaceAll('-', '/') : '—';
const albums = [...new Set([...albumOrder, ...songs.map(s => s.album)])]
  .filter(album => songs.some(s => s.album === album));
const tracks = songs.map((s,id) => ({...s, id, albumIndex:albums.indexOf(s.album)}));
const totals = albums.map(a => tracks.filter(s => s.album === a).length);
const posted = tracks.filter(t=>t.date).length;
const latest = dateText(tracks.map(t=>t.date).filter(Boolean).sort().at(-1));
const total = tracks.length;
$('posted').textContent=posted===total ? '全'+total+'曲投稿済み' : '全'+total+'曲中 '+posted+'曲投稿済み';
$('last').textContent='最終更新　'+latest;
$('updated').textContent='最終更新 '+latest;
const levels = new Set();
const buttons = [0,1,2,3,4,5].map(n => {
  const button = document.createElement('button');
  button.type='button';
  button.textContent=n?'★ '+n:'すべて';
  button.setAttribute('aria-label', n?'難易度 '+n:'全難易度');
  button.addEventListener('click',()=>{
    if (n===0) levels.clear();
    else if (levels.has(n)) levels.delete(n);
    else levels.add(n);
    render();
  });
  $('levels').append(button);
  return button;
});

const icons = {
 down:'<path d="m6 9 6 6 6-6"/>',
 disc:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12a6 6 0 0 1 6-6m6 6a6 6 0 0 1-6 6"/>',
};
function ico(name,size=18) {
  return `<svg class="ic i-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}
function stars(s) {
  if (!s.difficulty) return '<span class="rating">未設定</span>';
  const shapes = [1,2,3,4,5].map(i=>`<path class="${i <= s.difficulty ? 'on':'off'}" transform="translate(${(i-1)*21} 0)" d="M10 1 12.8 6.9 19.4 7.8 14.6 12.4 15.8 19 10 15.9 4.2 19 5.4 12.4 .6 7.8 7.2 6.9Z"/>`).join('');
  return `<span class="rating" role="img" aria-label="難易度 5段階中${s.difficulty}"><svg viewBox="0 0 104 20" aria-hidden="true">${shapes}</svg></span>`;
}
function video(s) {
  if(!/^https:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(s.youtube || '')) return '<span class="yt pending">未投稿</span>';
  return `<a class="yt" href="${escapeText(s.youtube)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeText(s.title)} をYouTubeで見る（新しいタブ）"><svg viewBox="0 0 24 17" width="21" height="16" aria-hidden="true"><rect width="24" height="17" rx="4.6" fill="currentColor"/><path d="M10 4.6v7.8L16.7 8.5Z" fill="white"/></svg>YouTube</a>`;
}
function date(s){ return `<time class="date" ${s.date?'datetime="'+escapeText(s.date)+'"':''}><span class="sr">投稿日 </span>${escapeText(dateText(s.date))}</time>`; }
function labelCount(i,n){return n===totals[i] ? `全${n}曲` : `${n}/${totals[i]}曲`;}
function albumName(s){return `<span class="record-name">${escapeText(s.album)}</span>`;}

function rows(items,flat){
    return `<table aria-label="${flat?'演奏一覧':escapeText(items[0].album)}">
      <thead><tr><th>曲名${flat?' / アルバム':''}</th><th>難易度</th><th class="note">ひとことコメント</th><th>投稿日</th><th>動画</th></tr></thead>
      <tbody>${items.map(s=>`<tr class="track"><th scope="row">${escapeText(s.title)}${flat?albumName(s):''}</th>
        <td class="rate">${stars(s)}</td><td class="comment note">${escapeText(s.comment)}</td>
        <td class="posted">${date(s)}</td><td class="video">${video(s)}</td></tr>`).join('')}</tbody></table>`;
  }

function selectTracks() {
  const word = normalize($('query').value);
  const sorted = tracks.filter(s =>
    (!word || normalize(s.title).includes(word) || normalize(s.album).includes(word)) &&
    (!levels.size || levels.has(s.difficulty)));
  const byAlbum=(a,b)=>a.albumIndex-b.albumIndex || a.id-b.id;
  const [field,order]=$('sort').value.split('-');
  return sorted.sort((a,b)=>{
    if (field==='album') return byAlbum(a,b);
    if (field==='title') return a.title.localeCompare(b.title,'ja') || byAlbum(a,b);
    if(!a[field] || !b[field]) return Number(!a[field])-Number(!b[field]) || byAlbum(a,b);
    const delta=field==='date' ? a.date.localeCompare(b.date) : a.difficulty-b.difficulty;
    return (order==='asc'?delta:-delta) || byAlbum(a,b);
  });
}

// アルバム目次は同じ一覧の中を移動する。検索語・難易度は保つ。
const links=albums.map((album,i)=>{
  const li=document.createElement('li');
  const b=document.createElement('button');
  b.innerHTML=`<span>${escapeText(album)}</span><small></small>`;
  b.addEventListener('click',()=>jumpTo(i));
  li.append(b);
  $('album-links').append(li);
  return b;
});
let groups=[];
let current=-1;
let target=null;
function setCurrent(id) {
  if(id===current) return;
  if(links[current]) links[current].removeAttribute('aria-current');
  current=id;
  if(links[id]) links[id].setAttribute('aria-current','location');
}
function jumpTo(id) {
  if($('sort').value!=='album'){
    $('sort').value='album';
    render();
  }
  const group=$('album-'+id);
  if (!group) return;
  const header=group.querySelector('.album-head');
  header.setAttribute('aria-expanded','true');
  $('songs-'+id).hidden=false;
  header.focus({preventScroll:true});
  group.scrollIntoView({block:'start',behavior:'instant'});
  // ページ末尾で上端までスクロールできない場合も指定した作品を選択中にする。
  target={id,y:window.scrollY};
  setCurrent(id);
  $('jump').value='';
}
function updatePosition() {
  $('back').hidden=window.scrollY<520;
  if(target && Math.abs(window.scrollY-target.y)<2) return;
  target=null;
  if(!groups.length) return setCurrent(-1);
  if(window.scrollY>0 && window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2){
    return setCurrent(+groups[groups.length-1].dataset.album);
  }
  const line=window.matchMedia('(max-width: 960px)').matches ? 83 : 42;
  const visible=groups.filter(g=>g.getBoundingClientRect().top<=line);
  setCurrent(+(visible[visible.length-1] || groups[0]).dataset.album);
}
function render(){
  const results=selectTracks();
  const albumMode=$('sort').value==='album';
  const filtering=$('query').value.trim() || levels.size;
  const byAlbum=albums.map((name,i)=>results.filter(s=>s.albumIndex===i));
  $('count').innerHTML=`<b>${results.length}</b>${filtering?' / '+total:''}曲`;
  $('reset').hidden=!filtering && albumMode;
  root.classList.toggle('flat',!albumMode);
  $('toc-hint').hidden=albumMode || !results.length;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i?levels.has(i):!levels.size));
  $('jump').replaceChildren(new Option('アルバムへ移動',''));
  $('jump').disabled=!results.length;
  byAlbum.forEach((items,i)=>{
    links[i].disabled=items.length===0;
    links[i].querySelector('small').textContent=items.length+'曲';
    if(items.length) $('jump').add(new Option(`${albums[i]}（${items.length}曲）`,i));
  });
  if(!results.length){
    $('list').innerHTML=`<div class="empty"><h2>該当する曲がありません</h2>
      <p>検索語や難易度を変えてみてください。</p><button data-reset>全曲に戻る</button></div>`;
  }else if(albumMode){
    $('list').innerHTML=byAlbum.map((items,i)=>!items.length?'':`
      <section class="group" id="album-${i}" data-album="${i}">
        <h2><button class="album-head" aria-expanded="true" aria-controls="songs-${i}">
          ${ico('disc',21)}<span>${escapeText(albums[i])}</span>
          <span class="group-count">${labelCount(i,items.length)}</span>${ico('down',19)}
        </button></h2>
        <div id="songs-${i}">${rows(items,false)}</div>
      </section>`).join('');
  }else $('list').innerHTML=rows(results,true);
  groups=[...$('list').querySelectorAll('.group')];
  target=null;
  updatePosition();
}
function reset(){
  $('query').value='';
  $('sort').value='album';
  levels.clear();
  render();
  window.scrollTo(0,0);
  $('query').focus({preventScroll:true});
}
$('query').addEventListener('input',render);
$('jump').addEventListener('change',e=>{
  if(e.target.value!=='') jumpTo(Number(e.target.value));
});
$('sort').addEventListener('change',()=>{
  const scrolled=$('list').getBoundingClientRect().top<0;
  render();
  if(scrolled) $('list').scrollIntoView({block:'start'});
});
$('reset').addEventListener('click',reset);
$('list').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.hasAttribute('data-reset'))return reset();
  if(!b.classList.contains('album-head'))return;
  const open=b.getAttribute('aria-expanded')==='true';
  b.setAttribute('aria-expanded',String(!open));
  $(b.getAttribute('aria-controls')).hidden=open;
  updatePosition();
});
['back','to-search'].forEach(id=>$(id).addEventListener('click',()=>{
  window.scrollTo(0,0);
  $('query').focus({preventScroll:true});
}));
let scheduled=false;
function onScroll(){
  if(scheduled)return;
  scheduled=true;
  requestAnimationFrame(()=>{updatePosition();scheduled=false});
}
window.addEventListener('scroll',onScroll,{passive:true});
window.addEventListener('resize',onScroll);
render();
