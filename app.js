const CATS = ['top','pants','trousers','shorts','footwear','accessory'];
const BOTTOMS = ['pants','trousers','shorts'];
const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const pick = a => a[Math.floor(Math.random()*a.length)];
const shuffle = a => [...a].sort(() => Math.random() - .5);

/* ---------- saving (IndexedDB holds photos safely) ---------- */
let S = { items:[], week:[], favs:[], plans:[] }, db, tab = 'Closet', filter = 'all', game = {score:0};
const open = indexedDB.open('campus-closet', 1);
open.onupgradeneeded = () => open.result.createObjectStore('s');
open.onsuccess = () => {
  db = open.result;
  const r = db.transaction('s').objectStore('s').get('data');
  r.onsuccess = () => { S = r.result || S; render(); };
};
const save = () => db.transaction('s','readwrite').objectStore('s').put(S,'data');

/* ---------- photos and colour ---------- */
function readPhoto(file) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 500/Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = img.width*k; c.height = img.height*k;
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0,0,c.width,c.height);
      x.drawImage(img,0,0,c.width,c.height);
      const d = x.getImageData(c.width*.35, c.height*.35, Math.max(1,c.width*.3), Math.max(1,c.height*.3)).data;
      let rgb = [0,0,0];
      for (let i=0;i<d.length;i+=4) for (let j=0;j<3;j++) rgb[j]+=d[i+j];
      const color = '#' + rgb.map(v => Math.round(v/(d.length/4)).toString(16).padStart(2,'0')).join('');
      URL.revokeObjectURL(img.src);
      ok({ img:c.toDataURL('image/jpeg',.8), color });
    };
    img.onerror = no;
    img.src = URL.createObjectURL(file);
  });
}
function hsl(hex) {
  const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255);
  const max = Math.max(r,g,b), min = Math.min(r,g,b), d = max-min, l = (max+min)/2;
  let h = 0;
  if (d) h = max===r ? ((g-b)/d+6)%6 : max===g ? (b-r)/d+2 : (r-g)/d+4;
  return { h:h*60, s: d ? d/(1-Math.abs(2*l-1)) : 0, l };
}
function score(a, b) {
  const x = hsl(a), y = hsl(b);
  const neutral = c => c.s<.18 || c.l<.18 || c.l>.85 || (c.h>200 && c.h<250 && c.l<.45);
  if (neutral(x) || neutral(y)) return 3;
  let d = Math.abs(x.h-y.h); if (d>180) d = 360-d;
  return d>150 ? 2.5 : d<50 ? 2 : .5;
}

/* ---------- outfits ---------- */
const of = (...cats) => S.items.filter(i => cats.includes(i.cat));
const byId = id => S.items.find(i => i.id===id);
const best = (base, list) => [...list].sort((a,b) => score(base.color,b.color)-score(base.color,a.color));
function coordinate(item) {
  const look = [item];
  const need = [['top',['top']],['bottom',BOTTOMS],['footwear',['footwear']],['accessory',['accessory']]];
  for (const [, cats] of need) {
    if (cats.includes(item.cat)) continue;
    const found = best(item, of(...cats))[0];
    if (found) look.push(found);
  }
  return look;
}
function makeWeek() {
  const tops = shuffle(of('top')), bottoms = of(...BOTTOMS);
  if (!tops.length || !bottoms.length) return alert('Upload at least one top and one bottom first.');
  const used = {};
  S.week = DAYS.map((_,i) => {
    const t = tops[i % tops.length];
    const b = shuffle(bottoms).sort((a,c) => (used[a.id]||0)-(used[c.id]||0) || score(t.color,c.color)-score(t.color,a.color))[0];
    used[b.id] = (used[b.id]||0)+1;
    const extra = ['footwear','accessory'].map(c => pick(best(t, of(c)).slice(0,3))).filter(Boolean);
    return [t,b,...extra].map(x => x.id);
  });
  save(); render();
}
const look = items => `<div class="look">${items.filter(Boolean).map(i =>
  `<figure><img src="${i.img}" alt="${esc(i.name)}"><figcaption>${esc(i.name)}</figcaption></figure>`).join('')}</div>`;
const favBtn = items => `<button data-a="favLook" data-id="${items.map(i=>i.id).join(',')}">♥ Save this fit</button>`;
const card = i => `<div class="tag"><img src="${i.img}" alt=""><b>${esc(i.name)}</b><br>${i.cat}<br>
  <button data-a="star" data-id="${i.id}" aria-label="Favourite">${i.fav?'★':'☆'}</button>
  <button data-a="style" data-id="${i.id}">Style it</button>
  <button data-a="del" data-id="${i.id}">Delete</button></div>`;

const IDEAS = {
  top:['Tuck it in with a belt','Layer over or under a shirt or jacket','Knot at the waist','Wear loose with straight-fit bottoms'],
  pants:['Tucked tee and sneakers','Oversized shirt and flats','Fitted top and boots','Kurti or short kurta for ethnic day'],
  trousers:['Shirt and loafers for presentations','Crop top and sneakers','Sweater vest over a white shirt','Plain tee with an open overshirt'],
  shorts:['Oversized tee and sneakers','Open shirt over a tank top','Tucked polo with white shoes'],
  footwear:['Match it with your bag','Repeat its colour in one accessory','Keep the outfit neutral so it stands out'],
  accessory:['Use as the one pop of colour','Pair with an all-neutral fit','Match it to your footwear']
};
const WHERE = { top:'Classes, outings, fests', pants:'Classes, library, travel', trousers:'Presentations, internships, seminars', shorts:'Weekends, trips, sports day', footwear:'Daily classes, events', accessory:'Any day, fests, parties' };

function styleModal(i) {
  const partners = i.cat==='top' ? of(...BOTTOMS) : BOTTOMS.includes(i.cat) ? of('top') : of('top',...BOTTOMS);
  const shoes = i.cat==='footwear' ? 1 : Math.max(1, of('footwear').length);
  $('#modal').innerHTML = `<h2>${esc(i.name)}</h2><h3>Best coordinated fit</h3>${look(coordinate(i))}${favBtn(coordinate(i))}
    <p><b>${partners.length*shoes} possible combinations</b> in your wardrobe. Where to wear: ${WHERE[i.cat]}.</p>
    <h3>Ways to style it</h3><ul>${IDEAS[i.cat].map(t=>`<li>${t}</li>`).join('')}</ul>
    <h3>Try it with</h3>${best(i,partners).slice(0,5).map(p=>look([i,p])).join('') || '<p>Upload more clothes to see pairings.</p>'}
    <div class="row"><button data-a="close">Close</button></div>`;
  $('#modal').showModal();
}

/* ---------- inspiration ---------- */
const INSPO = [
  ['Lecture day','White tee, blue jeans, white sneakers, tote bag',['#ffffff','#3b5b8c','#eeeeee']],
  ['Presentation','Light blue shirt, black trousers, loafers, watch',['#b8d0ee','#16161a','#5a3a28']],
  ['Fest night','Black top, cargo pants, chunky sneakers, hoops',['#16161a','#6b7048','#c9c9c9']],
  ['Ethnic day','Short kurta, straight jeans, juttis, jhumkas',['#a8324a','#3b5b8c','#c9a23f']],
  ['Lazy Monday','Oversized hoodie, joggers, slides, cap',['#9a9ca5','#24262e','#ffffff']],
  ['Weekend trip','Striped tee, beige shorts, sneakers, backpack',['#2d4373','#d3bd93','#ffffff']]
];

/* ---------- games ---------- */
const COLORS = {White:'#ffffff',Black:'#16161a',Navy:'#1f2f5c',Beige:'#d8c3a0',Red:'#c62f3b',Green:'#2f8a55',Orange:'#ef7f22',Purple:'#7c4bb3',Pink:'#ee7fae',Yellow:'#f3c623'};
function colourRound() {
  const names = shuffle(Object.keys(COLORS)), base = names[0];
  const opts = names.slice(1,5).sort((a,b) => score(COLORS[base],COLORS[b])-score(COLORS[base],COLORS[a]));
  game.c = { base, opts:shuffle(opts), top:score(COLORS[base],COLORS[opts[0]]) };
  game.msg = ''; render();
}
const sw = n => `<span class="swatch" style="background:${COLORS[n]}"></span>`;

/* ---------- pages ---------- */
const pages = {
  Closet: () => `<h2>Add clothes</h2><div class="row">
      <input type="file" id="files" accept="image/*" multiple>
      <input id="name" placeholder="Name, e.g. black crop top">
      <select id="cat">${CATS.map(c=>`<option>${c}</option>`).join('')}</select>
      <button class="main" data-a="add">Add to wardrobe</button></div>
    <div class="row">${['all',...CATS].map(c=>`<button class="${filter===c?'main':''}" data-a="filter" data-id="${c}">${c}</button>`).join('')}</div>
    <div class="grid">${S.items.filter(i=>filter==='all'||i.cat===filter).map(card).join('') || '<p>Nothing here yet. Add your first photo above.</p>'}</div>`,
  Week: () => `<h2>Your 7-day plan</h2><button class="main" data-a="week">Suggest a new week</button>
    ${S.week.map((ids,d) => `<div class="day"><h3>${DAYS[d]}</h3>${look(ids.map(byId))}
      <div class="row">${ids.map((id,n) => { const cur = byId(id); return cur ? `<select data-day="${d}" data-n="${n}" aria-label="Change item">${
        (BOTTOMS.includes(cur.cat)?of(...BOTTOMS):of(cur.cat)).map(o=>`<option value="${o.id}" ${o.id===id?'selected':''}>${esc(o.name)}</option>`).join('')}</select>` : ''; }).join('')}
      ${favBtn(ids.map(byId).filter(Boolean))}</div></div>`).join('')}`,
  Favourites: () => `<h2>Favourite fits</h2>${S.favs.map((ids,n)=>`<div class="day">${look(ids.map(byId))}<button data-a="unfav" data-id="${n}">Remove</button></div>`).join('') || '<p>Save a fit from your week or from Style it.</p>'}
    <h2>Starred pieces</h2><div class="grid">${S.items.filter(i=>i.fav).map(card).join('')}</div>`,
  Games: () => `<h2>Score: ${game.score}</h2>
    <h3>Colour match</h3>${game.c ? `<p>Which colour goes best with ${game.c.base}?</p>${sw(game.c.base)}<div class="row">${game.c.opts.map(o=>`<button data-a="guess" data-id="${o}">${sw(o)}<br>${o}</button>`).join('')}</div>` : ''}
    <button class="main" data-a="colour">New colour round</button>
    <h3>Outfit match</h3>${game.o ? `<p>Which bottom suits this top?</p>${look([byId(game.o.top)])}<div class="row">${game.o.opts.map(id=>byId(id)).filter(Boolean).map(b=>`<button data-a="fit" data-id="${b.id}">${look([b])}</button>`).join('')}</div>` : ''}
    <button class="main" data-a="outfit">New outfit round</button><p role="status"><b>${game.msg||''}</b></p>`,
  'Wishlist & Plans': () => `<h2>Save for later</h2><div class="row">
      <select id="ptype"><option>Wishlist</option><option>Event collection</option></select>
      <input type="file" id="pfile" accept="image/*">
      <input id="pname" placeholder="Nykaa jeans, Goa trip...">
      <input type="date" id="pdate" aria-label="Buy or event date">
      <input id="plink" placeholder="Link or note">
      <button class="main" data-a="plan">Save</button></div>
    ${['Wishlist','Event collection'].map(t=>`<h3>${t}</h3><div class="grid">${S.plans.filter(p=>p.type===t).map(p=>`<div class="tag"><img src="${p.img}" alt=""><b>${esc(p.name)}</b><br>${p.date||'No date'}<br>${esc(p.note)}<br><button data-a="unplan" data-id="${p.id}">Remove</button></div>`).join('')}</div>`).join('')}`,
  'College Fits': () => `<h2>Campus pinboard</h2><div class="grid">${INSPO.map(([t,d,c])=>`<div class="tag"><h3>${t}</h3><p>${d}</p>${c.map(x=>`<span class="dot" style="background:${x};border:1px solid var(--line)"></span>`).join(' ')}</div>`).join('')}</div>`
};
function render() {
  $('#nav').innerHTML = Object.keys(pages).map(p=>`<button class="${p===tab?'on':''}" data-a="tab" data-id="${p}">${p}</button>`).join('');
  $('#app').innerHTML = pages[tab]();
}

/* ---------- clicks ---------- */
const actions = {
  tab: id => tab = id,
  filter: id => filter = id,
  async add() {
    const files = [...$('#files').files], name = $('#name').value.trim(), cat = $('#cat').value;
    if (!files.length) return alert('Choose a photo first.');
    for (const [n,f] of files.entries())
      S.items.push({ id:uid(), cat, name: name ? name+(files.length>1?' '+(n+1):'') : f.name.split('.')[0], ...await readPhoto(f) });
  },
  star: id => { const i = byId(id); i.fav = !i.fav; },
  del: id => {
    if (!confirm('Delete this item?')) return;
    S.items = S.items.filter(i=>i.id!==id);
    S.week = S.week.map(d=>d.filter(x=>x!==id));
    S.favs = S.favs.map(d=>d.filter(x=>x!==id)).filter(d=>d.length);
  },
  week: makeWeek,
  favLook: id => { if (!S.favs.some(f=>f.join()===id)) S.favs.push(id.split(',')); alert('Saved to Favourites.'); },
  unfav: n => S.favs.splice(n,1),
  colour: colourRound,
  guess: n => {
    const right = score(COLORS[game.c.base],COLORS[n]) === game.c.top;
    if (right) game.score++;
    game.msg = right ? 'Great match!' : 'Try a neutral or a contrasting colour next time.';
    game.c = null;
  },
  outfit: () => {
    const tops = of('top'), bottoms = of(...BOTTOMS);
    if (!tops.length || bottoms.length<2) return alert('Add 1 top and 2 bottoms to play.');
    game.o = { top:pick(tops).id, opts:shuffle(bottoms).slice(0,3).map(b=>b.id) }; game.msg = '';
  },
  fit: id => {
    const t = byId(game.o.top);
    const top = Math.max(...game.o.opts.map(o=>score(t.color,byId(o).color)));
    const right = score(t.color,byId(id).color) === top;
    if (right) game.score++;
    game.msg = right ? 'Nice styling!' : 'Another option matches better.';
    game.o = null;
  },
  async plan() {
    const f = $('#pfile').files[0];
    if (!f) return alert('Choose a photo or screenshot.');
    const type = $('#ptype').value, name = $('#pname').value, date = $('#pdate').value, note = $('#plink').value;
    S.plans.push({ id:uid(), type, name, date, note, img:(await readPhoto(f)).img });
  },
  unplan: id => S.plans = S.plans.filter(p=>p.id!==id)
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const { a, id } = b.dataset;
  if (a==='close') return $('#modal').close();
  if (a==='style') return styleModal(byId(id));
  await actions[a](id);
  save();
  if (a!=='favLook') render();
});
document.addEventListener('change', e => {
  const { day, n } = e.target.dataset;
  if (day === undefined) return;
  S.week[day][n] = e.target.value; save(); render();
});