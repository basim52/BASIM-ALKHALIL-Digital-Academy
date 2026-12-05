import { ADVANCED_PART2_TRACK as T } from '../src/data/saraTracks/advancedPart2';
import { ADVANCED_TRACK } from '../src/data/saraTracks/advanced';
import { trackLevels, buildLevelTest } from '../src/lib/saraLevelTests';
import { SARA_P2_VISUALS } from '../src/data/saraP2Visuals';
import { existsSync } from 'fs';
let e=0;
const a1=new Set(ADVANCED_TRACK.lessons.map(l=>l.id));
for (const l of T.lessons){ if(a1.has(l.id)) {e++;console.log('id clash',l.id);} const v=SARA_P2_VISUALS[l.id]; if(!v){e++;console.log('no visual',l.id);continue;} v.images.forEach(p=>{ if(!existsSync('public'+p)){e++;console.log('missing',p);} }); if(l.content!.example.length!==v.images.length){e++;console.log('example/image count',l.id);} }
for (const lv of trackLevels(T)) for(let r=0;r<20;r++){ const n=buildLevelTest(lv.lessons).length; if(n<10||n>20){e++;console.log(lv.id,n);} }
console.log('lessons',T.lessons.length,'levels',trackLevels(T).map(l=>l.id+':'+l.lessons.length).join(','),'errors',e); process.exit(e?1:0);
