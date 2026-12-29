/* The drivers, and the two clubs beside the missions: the Drift Zone and the Drag Strip. */
'use strict';
/* id, name, role, words, suit colours. The pictures are in img/crew: NAME.webp (waist up) and NAME_s.webp (face). */
const CREW = [
  { id: 'kai', name: 'Kai', role: 'Street king', line: 'Grew up on wet city roads. Never lifts.', suit: ['#e0182d', '#14161f'], no: 23 },
  { id: 'juno', name: 'Juno', role: 'Drift queen', line: 'Sideways is the only way forward.', suit: ['#0f8a50', '#ffe04a'], no: 11 },
  { id: 'rook', name: 'Rook', role: 'Heavy hitter', line: 'If you block the road, he moves you.', suit: ['#1748cc', '#ff8a1f'], no: 46 },
  { id: 'mina', name: 'Mina', role: 'Precision driver', line: 'Knows every corner by the centimetre.', suit: ['#e23a8a', '#f4f6fb'], no: 8 },
  { id: 'blaze', name: 'Blaze', role: 'Drag star', line: 'Wins before the light is fully green.', suit: ['#ff7a1f', '#2a2f3a'], no: 88 },
  { id: 'vex', name: 'Vex', role: 'Night rider', line: 'You see her tail lights and nothing else.', suit: ['#7a35e8', '#14161f'], no: 31 },
  { id: 'mako', name: 'Mako', role: 'Coast runner', line: 'Calm like the sea, fast like the wind.', suit: ['#0ab4b8', '#e0182d'], no: 64 },
  { id: 'zara', name: 'Zara', role: 'Desert rally', line: 'Dust, jumps and no brakes.', suit: ['#ff8a1f', '#14161f'], no: 54 },
  { id: 'orin', name: 'Orin', role: 'The veteran', line: 'Thirty years of racing in his hands.', suit: ['#c9a24a', '#5a6270'], no: 19 },
  { id: 'sable', name: 'Sable', role: 'Ice cold', line: 'Quiet at the start, first at the finish.', suit: ['#c4142a', '#ffc65c'], no: 77 },
  { id: 'leo', name: 'Leo', role: 'Rising star', line: 'New here, and already on the podium.', suit: ['#ffc21a', '#1748cc'], no: 5 },
  { id: 'dante', name: 'Dante', role: 'Showman', line: 'Drives for the crowd and beats the clock.', suit: ['#2f86ff', '#10131c'], no: 13 }
];
/* Drivers who keep the helmet on. */
const HELMS = [
  ['Ember', 'Helmet on, visor down', 'Two white stripes and full speed.', '#ff7a1f', '#14161f', 7], ['Wave', 'Eyes on the road', 'Smooth like water, quick like a storm.', '#1748cc', '#ff8a1f', 11], ['Arrow', 'Helmet on, visor down', 'Always the shortest way to the finish.', '#e0182d', '#2a2f3a', 23], ['Checker', 'Eyes on the road', 'Sees the chequered flag before the others.', '#12b886', '#f4f6fb', 64],
  ['Volt', 'Helmet on, visor down', 'Like lightning: you see it when it is over.', '#ffc21a', '#14161f', 46], ['Neon', 'Eyes on the road', 'Glows in every night race.', '#8a3ffc', '#5affe0', 31], ['Split', 'Helmet on, visor down', 'Half shadow, half fire.', '#10131c', '#ff8a1f', 88], ['Star', 'Eyes on the road', 'Here to collect all of them.', '#f4f6fb', '#e0182d', 5]
].map(([name, role, line, a, b, no], i) => ({ id: 'h' + i, name, role, line, suit: [a, b], no }));
const isHelm = id => /^h[0-7]$/.test(id || '');
const crew = id => CREW.find(c => c.id === id) || HELMS.find(c => c.id === id), crewPic = (id, big) => `img/crew/${id}${big ? '' : '_s'}.webp`;
/* The driver the player chose. The seven rivals of a race are always other people. */
const myCrew = () => crew(Save.me && Save.me.ch) || CREW[0];
const rivals = () => ['kai', 'rook', 'juno', 'blaze', 'mako', 'vex', 'orin', 'zara'].filter(i => i !== myCrew().id || (Save.me && Save.me.pic)).map(crew);

/* ---------- Clubs: 12 events each. Every event has three stars and opens the next one. ---------- */
const CLUB = {
  drift: {
    name: 'Drift Zone', line: 'Angle, speed and style. Hit the clipping points and keep the chain alive.', rank: ['Rookie', 'Slider', 'Sideways', 'Smoke Master', 'Drift King'], car: 'ronin', icon: 'drift',
    ev: [
      [0, 1, 'Back Alley', 1900, 4500, null, ['clips', 2], ['chain', 2500]], [0, 0, 'Neon Tandem', 2100, 6500, ['mina', .80], ['near2', 15], ['clips', 2]], [0, 2, 'Rain Dance', 2300, 8500, null, ['angle', 46], ['chain', 4500]],
      [1, 0, 'Sunset Slide', 2400, 10000, null, ['clips', 3], ['chain', 5000]], [1, 1, 'Coast Tandem', 2500, 11500, ['mako', .86], ['near2', 20], ['angle', 48]], [1, 2, 'Moonlight Touge', 3200, 15000, null, ['clips', 4], ['dscore', 24000]],
      [2, 0, 'Dust Trails', 2600, 14000, null, ['angle', 50], ['chain', 7000]], [2, 1, 'Canyon Tandem', 2700, 15500, ['zara', .92], ['near2', 24], ['clips', 4]], [2, 2, 'Sandstorm', 3300, 20000, null, ['chain', 9000], ['dscore', 28000]],
      [3, 0, 'Orbit Glide', 2800, 19000, null, ['clips', 5], ['chain', 9500]], [3, 1, 'Nebula Tandem', 2900, 21000, ['vex', .97], ['near2', 28], ['angle', 52]], [3, 2, 'King of Drift', 3600, 27000, ['juno', 1], ['near2', 36], ['dscore', 38000]]
    ]
  },
  drag: {
    name: 'Drag Strip', line: 'Watch the lights, launch on green and shift in the green zone.', rank: ['Rookie', 'Launcher', 'Quick Shift', 'Strip Boss', 'Drag Legend'], car: 'dart', icon: 'drag',
    ev: [
      [0, 1, 'Street Cup, semi-final', 402, 0, ['leo', .78], ['reactOk', .5], ['perfect', 2]], [0, 0, 'Street Cup, final', 402, 0, ['kai', .82], ['reactOk', .4], ['perfect', 3]], [0, 2, 'Storm Challenge', 402, 0, ['vex', .86], ['reactOk', .35], ['perfect', 3]],
      [1, 1, 'Coast Cup, semi-final', 604, 0, ['mako', .87], ['reactOk', .4], ['perfect', 3]], [1, 0, 'Coast Cup, final', 604, 0, ['dante', .90], ['reactOk', .35], ['perfect', 4]], [1, 2, 'Moonlight Mile', 804, 0, ['sable', .92], ['reactOk', .3], ['perfect', 4]],
      [2, 0, 'Canyon Cup, semi-final', 604, 0, ['zara', .94], ['reactOk', .35], ['perfect', 4]], [2, 1, 'Canyon Cup, final', 804, 0, ['rook', .96], ['reactOk', .3], ['perfect', 4]], [2, 2, 'Dust Devil', 1005, 0, ['orin', .98], ['reactOk', .28], ['perfect', 5]],
      [3, 0, 'Orbit Cup, semi-final', 804, 0, ['mina', 1], ['reactOk', .3], ['perfect', 4]], [3, 1, 'Orbit Cup, final', 1005, 0, ['juno', 1.03], ['reactOk', .27], ['perfect', 5]], [3, 2, 'The Legend', 1207, 0, ['blaze', 1.035], ['reactOk', .25], ['perfect', 5]]
    ]
  }
};
for (const k in CLUB) CLUB[k].ev = CLUB[k].ev.map(([w, v, name, len, n, foe, g2, g3], id) => ({ sp: k, id, w, v, mode: k, name, len: k === 'drag' ? len + 40 : Math.round(len * 1.3), dist: len, n, foe: foe && { ...crew(foe[0]), skill: foe[1], car: (id + w) % 4 }, skill: foe ? foe[1] : 1, rivals: foe ? 1 : 0, traffic: 0, g2, g3, no: id + 1, seed: 60 + id * 3 + (k === 'drag' ? 50 : 0), pay: 300 + w * 130 + (foe ? 120 : 0) }));
const clubGot = l => ((Save.club || {})[l.sp] || {})[l.id] || [], clubOpen = l => l.id === 0 || !!clubGot(CLUB[l.sp].ev[l.id - 1])[0], clubRank = k => CLUB[k].rank[Math.min(4, Math.floor(clubStars(k) / 8))];
const distName = m => m === 402 ? '1/4 mile' : m === 804 ? '1/2 mile' : m === 1207 ? '3/4 mile' : m + ' m';
/* Views on the road. */
const CAMS = ['Chase', 'Far', 'Bonnet', 'Driver'];

Object.assign(ZH, {
  'Win {n} stars in the Drift Zone': '在漂移區獲得 {n} 顆星', 'Win {n} stars at the Drag Strip': '在直線賽道獲得 {n} 顆星', 'Hit {n} clipping points': '通過 {n} 個切點', 'React in under {n} s': '反應時間低於 {n} 秒', 'Reach a drift angle of {n}°': '漂移角度達到 {n}°', 'Stay close for {n} seconds': '貼近對手 {n} 秒', 'Clipping points': '切點', 'Reaction': '反應', 'Angle': '角度', 'Close': '貼近', 'Follow {c} and score {n} points': '跟隨 {c} 並獲得 {n} 分', 'Beat {c} to the line': '先於 {c} 到達終點',
  'Drift coupe': '漂移跑車', 'Drag machine': '直線加速車', 'Off-roader': '越野車', 'Track special': '賽道特製', 'Built to go sideways, big angle and big smoke': '為側滑而生，大角度大煙霧', 'Long nose, wide tyres, made for the strip': '長車頭寬輪胎，為直線而造', 'Tall and tough, pushes everybody aside': '高大強悍，推開所有對手', 'Glued to the road at any speed': '任何速度都緊貼路面',
  'Finish': '漆面', 'Parts': '改裝件', 'Brakes': '煞車', 'Windows': '車窗', 'Tyre smoke': '輪胎煙霧', 'Interior': '內裝', 'Gloss': '亮面', 'Satin': '緞面', 'Matte': '消光', 'Metallic': '金屬', 'Pearl': '珍珠', 'Chameleon': '變色龍', 'Bonnet scoop': '引擎蓋進氣口', 'Supercharger': '機械增壓器', 'Shark fin': '鯊魚鰭', 'Light bar': '燈條', 'Rear blade': '尾翼刀片', 'Yellow': '黃色', 'Green': '綠色', 'Clear': '透明', 'Smoke': '燻黑', 'Limo black': '全黑', 'Blue mirror': '藍色鏡面', 'Rose mirror': '玫瑰鏡面', 'White': '白色', 'Pink': '粉紅', 'Purple': '紫色', 'Black': '黑色',
  'Street king': '街頭之王', 'Drift queen': '漂移女王', 'Heavy hitter': '重擊手', 'Precision driver': '精準車手', 'Drag star': '直線之星', 'Night rider': '夜行者', 'Coast runner': '海岸車手', 'Desert rally': '沙漠拉力', 'The veteran': '老將', 'Ice cold': '冷若冰霜', 'Rising star': '新星', 'Showman': '表演家',
  'Grew up on wet city roads. Never lifts.': '在濕滑的城市道路長大，從不鬆油門。', 'Sideways is the only way forward.': '側滑是唯一的前進方式。', 'If you block the road, he moves you.': '擋路的人都會被他推開。', 'Knows every corner by the centimetre.': '熟悉每個彎道的每一公分。', 'Wins before the light is fully green.': '綠燈未亮已經贏了。', 'You see her tail lights and nothing else.': '你只能看到她的尾燈。', 'Calm like the sea, fast like the wind.': '靜如海，快如風。', 'Dust, jumps and no brakes.': '沙塵、飛躍、不煞車。', 'Thirty years of racing in his hands.': '三十年賽車經驗。', 'Quiet at the start, first at the finish.': '起步安靜，衝線第一。', 'New here, and already on the podium.': '初來乍到，已登頒獎台。', 'Drives for the crowd and beats the clock.': '為觀眾而開，更戰勝時間。',
  'Drift Zone': '漂移區', 'Drag Strip': '直線賽道', 'Career': '生涯', 'Drag': '直線', 'Angle, speed and style. Hit the clipping points and keep the chain alive.': '角度、速度與風格。通過切點，保持連擊。', 'Watch the lights, launch on green and shift in the green zone.': '看燈起步，綠區換檔。', 'Slider': '滑行者', 'Sideways': '側滑手', 'Smoke Master': '煙霧大師', 'Drift King': '漂移之王', 'Launcher': '起步手', 'Quick Shift': '快速換檔', 'Strip Boss': '賽道老大', 'Drag Legend': '直線傳奇',
  'Back Alley': '後巷', 'Neon Tandem': '霓虹雙人', 'Rain Dance': '雨中舞', 'Sunset Slide': '日落滑行', 'Coast Tandem': '海岸雙人', 'Moonlight Touge': '月光山道', 'Dust Trails': '沙塵之路', 'Canyon Tandem': '峽谷雙人', 'Orbit Glide': '軌道滑翔', 'Nebula Tandem': '星雲雙人', 'King of Drift': '漂移之巔', 'Street Cup, semi-final': '街頭盃準決賽', 'Street Cup, final': '街頭盃決賽', 'Storm Challenge': '風暴挑戰', 'Coast Cup, semi-final': '海岸盃準決賽', 'Coast Cup, final': '海岸盃決賽', 'Moonlight Mile': '月光之路', 'Canyon Cup, semi-final': '峽谷盃準決賽', 'Canyon Cup, final': '峽谷盃決賽', 'Dust Devil': '塵捲風', 'Orbit Cup, semi-final': '軌道盃準決賽', 'Orbit Cup, final': '軌道盃決賽', 'The Legend': '傳奇',
  'Chase': '追尾', 'Far': '遠景', 'Bonnet': '引擎蓋', 'Driver': '車手視角', 'Camera': '視角', 'Change view': '切換視角', 'View: {v}': '視角：{v}', 'Choose your driver': '選擇車手', 'Drivers': '車手', 'Helmets': '頭盔', 'Photo': '照片', 'Driver view': '車手視角', 'Front': '前', 'Side': '側', 'Back view': '後', 'Wheels view': '輪', 'Inside': '車內', 'Hide menu': '隱藏選單', 'Show menu': '顯示選單', 'Event {n}': '第 {n} 場', 'Win event {n} to open': '贏得第 {n} 場解鎖', 'Tandem': '雙人', 'Solo': '單人', '{n} of 12 events won': '已贏 {n}/12 場', 'Next event': '下一場', 'Launch': '起步', 'Launch on green': '綠燈起步', 'Red light': '搶跑', 'Perfect launch': '完美起步', 'Good launch': '起步不錯', 'Wheelspin': '輪胎打滑', 'Slow launch': '起步太慢', 'Clipping point': '切點', 'Too far': '太遠', 'Gap': '距離', 'Best angle': '最大角度', 'Grade': '評級', '60 feet': '60 呎', 'Trap speed': '終點速度', 'Time slip': '成績單', 'Style points': '風格分', 'Stay close and slide together. Points count more when the gap is small.': '貼近對手一起漂移，距離越近得分越高。', 'Slide through the marked corners for bonus points.': '漂移通過標記彎道可得額外分數。', 'Tap Launch on green, then Shift each time the bar turns green.': '綠燈時點起步，每次變綠時換檔。', 'You win': '你贏了', 'Beat {c} in the final': '擊敗 {c}', 'New': '新', 'Around': '環繞', 'Ember': '餘燼', 'Wave': '波浪', 'Arrow': '飛箭', 'Checker': '格旗', 'Volt': '電光', 'Neon': '霓虹', 'Split': '雙色', 'Star': '星星', 'Helmet on, visor down': '戴盔，面罩放下', 'Eyes on the road': '緊盯賽道', 'Two white stripes and full speed.': '兩道白線，全速前進。', 'Smooth like water, quick like a storm.': '順如流水，快如風暴。', 'Always the shortest way to the finish.': '永遠走最短的路衝線。', 'Sees the chequered flag before the others.': '比別人先看到格子旗。', 'Like lightning: you see it when it is over.': '如閃電，看見時已結束。', 'Glows in every night race.': '每場夜賽都在發光。', 'Half shadow, half fire.': '一半是影，一半是火。', 'Here to collect all of them.': '來收集所有星星。', 'Car': '車輛', 'Mastery': '熟練度', '1/4 mile': '1/4 英里', '1/2 mile': '1/2 英里', '3/4 mile': '3/4 英里', 'Endless': '無盡', 'Wheel': '輪'
});
