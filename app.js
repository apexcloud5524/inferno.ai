const canvas = document.getElementById('playground');
const ctx = canvas.getContext('2d');
const controlsEl = document.getElementById('controls');
const titleEl = document.getElementById('experimentTitle');
const objectInfo = document.getElementById('objectInfo');

let paused = false;
let width = 0;
let height = 0;
let dpr = 1;
let scene = null;
let particles = [];
let frame = 0;
let lastTime = performance.now();
let fpsTime = lastTime;
let fpsFrames = 0;

const presets = {
  blackhole: {
    title: 'Black hole', subtitle: 'Interactive gravitational visualization', controls: [
      ['Mass', 'mass', 10, 1, 30, 1, 'M☉'], ['Gravity', 'gravity', 65, 10, 100, 1, '%'],
      ['Disk speed', 'speed', 2, .2, 5, .1, '×'], ['Glow', 'glow', 72, 20, 100, 1, '%'],
      ['Spin', 'spin', 4, 0, 10, .1, '°']
    ], color: '#ff8a3d'
  },
  fusion: {
    title: 'Fusion reactor', subtitle: 'Magnetic plasma containment', controls: [
      ['Temperature', 'temperature', 150, 20, 300, 1, 'MK'], ['Magnetic field', 'magnetism', 70, 10, 100, 1, 'T'],
      ['Plasma speed', 'speed', 3, .2, 8, .1, '×'], ['Density', 'density', 55, 10, 100, 1, '%'],
      ['Intensity', 'glow', 80, 20, 100, 1, '%']
    ], color: '#58aaff'
  },
  solar: {
    title: 'Solar system', subtitle: 'Orbital gravity model', controls: [
      ['Orbit speed', 'speed', 1.2, .1, 4, .1, '×'], ['Planet size', 'size', 7, 3, 15, 1, 'px'],
      ['Distance', 'distance', 54, 35, 75, 1, '%'], ['Eccentricity', 'eccentricity', 15, 0, 50, 1, '%'],
      ['Gravity', 'gravity', 60, 20, 100, 1, '%']
    ], color: '#ffb43b'
  },
  pendulum: {
    title: 'Double pendulum', subtitle: 'Coupled harmonic motion', controls: [
      ['Gravity', 'gravity', 9.8, 1, 20, .1, 'm/s²'], ['Length 1', 'length1', 120, 60, 180, 1, 'px'],
      ['Length 2', 'length2', 100, 50, 160, 1, 'px'], ['Damping', 'damping', 1, 0, 5, .1, '×'],
      ['Trail', 'trail', 65, 10, 100, 1, '%']
    ], color: '#ff6f61'
  },
  particle: {
    title: 'Particle field', subtitle: 'Emergent particle dynamics', controls: [
      ['Particles', 'count', 160, 20, 400, 10, ''], ['Speed', 'speed', 2, .2, 5, .1, '×'],
      ['Attraction', 'gravity', 50, 0, 100, 1, '%'], ['Turbulence', 'turbulence', 30, 0, 100, 1, '%'],
      ['Glow', 'glow', 70, 20, 100, 1, '%']
    ], color: '#bc72ff'
  },
  generic: {
    title: 'Physics object', subtitle: 'Generated procedural simulation', controls: [
      ['Scale', 'size', 60, 20, 100, 1, '%'], ['Motion', 'speed', 2, .2, 5, .1, '×'],
      ['Energy', 'energy', 65, 10, 100, 1, '%'], ['Chaos', 'chaos', 30, 0, 100, 1, '%'],
      ['Glow', 'glow', 70, 20, 100, 1, '%']
    ], color: '#ff5a36'
  }
};

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  width = rect.width; height = rect.height;
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function valueFor(key, fallback) {
  const el = document.querySelector(`[data-key="${key}"]`);
  return el ? Number(el.value) : fallback;
}

function renderControls(preset) {
  controlsEl.innerHTML = '';
  preset.controls.forEach(([label, key, value, min, max, step, unit]) => {
    const control = document.createElement('div'); control.className = 'control';
    const fill = ((value - min) / (max - min)) * 100;
    control.innerHTML = `<div class="control-top"><label>${label}</label><output>${value}${unit ? ' ' + unit : ''}</output></div><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${value}" style="--fill:${fill}%">`;
    const input = control.querySelector('input');
    input.addEventListener('input', () => {
      const percent = ((input.value - min) / (max - min)) * 100;
      input.style.setProperty('--fill', percent + '%');
      control.querySelector('output').textContent = input.value + (unit ? ' ' + unit : '');
    });
    controlsEl.appendChild(control);
  });
}

function resetParticles(preset) {
  particles = [];
  if (!preset) return;
  const count = preset === 'particle' ? valueFor('count', 160) : 180;
  for (let i = 0; i < count; i++) {
    particles.push({ x: Math.random()*width, y: Math.random()*height, vx:(Math.random()-0.5)*2, vy:(Math.random()-0.5)*2, r:Math.random()*2+0.4, phase:Math.random()*6.28 });
  }
}

function parsePrompt(prompt) {
  const text = prompt.toLowerCase();
  let key = 'generic';
  if (/black|hole|singularity|gravity/.test(text) && !/solar/.test(text)) key = 'blackhole';
  else if (/fusion|reactor|plasma|tokamak|nuclear/.test(text)) key = 'fusion';
  else if (/solar|planet|orbit|star|galaxy/.test(text)) key = 'solar';
  else if (/pendulum|swing|double/.test(text)) key = 'pendulum';
  else if (/particle|atom|electron|quantum|cloud/.test(text)) key = 'particle';
  const preset = presets[key];
  scene = key; frame = 0;
  titleEl.textContent = preset.title;
  objectInfo.innerHTML = `<strong>${preset.title}</strong><span>${preset.subtitle}</span>`;
  renderControls(preset);
  resetParticles(key);
  document.querySelectorAll('.history-item').forEach(x => x.classList.toggle('active', x.dataset.prompt && x.dataset.prompt.toLowerCase().includes(preset.title.toLowerCase().split(' ')[0])));
}

function stars() {
  ctx.fillStyle = '#07070a'; ctx.fillRect(0,0,width,height);
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  for (let i=0;i<90;i++) { const x=(i*157.3%width); const y=(i*i*19.7%height); ctx.fillRect(x,y,i%5===0?1.4:.7,.7); }
}

function drawBlackHole() {
  stars();
  const cx=width*.5, cy=height*.5;
  const mass=valueFor('mass',10), gravity=valueFor('gravity',65)/100;
  const speed=valueFor('speed',2), glow=valueFor('glow',72)/100, spin=valueFor('spin',4);
  const r=42+mass*.7;
  ctx.save(); ctx.translate(cx,cy);
  ctx.rotate(frame*.001*spin);
  for(let i=18;i>0;i--) { ctx.beginPath(); ctx.ellipse(0,0,r*2.2*(i/18),r*.58*(i/18),0,0,Math.PI*2); ctx.strokeStyle=`rgba(255,${90+i*5},55,${glow*.025})`; ctx.lineWidth=7; ctx.stroke(); }
  for(let i=0;i<180;i++) { const a=i*.13+frame*.012*speed; const rr=r*1.25+i*1.15*(.55+gravity*.45); ctx.beginPath(); ctx.arc(Math.cos(a)*rr,Math.sin(a)*rr*.36,Math.random()*1.3+.3,0,Math.PI*2); ctx.fillStyle=i%8?'rgba(255,175,95,.8)':'rgba(255,236,180,.9)'; ctx.fill(); }
  ctx.restore();
  const grad=ctx.createRadialGradient(cx,cy,r*.15,cx,cy,r*1.18); grad.addColorStop(0,'#000'); grad.addColorStop(.72,'#000'); grad.addColorStop(.78,'rgba(255,120,40,.8)'); grad.addColorStop(.84,'rgba(255,70,20,.15)'); grad.addColorStop(1,'transparent');
  ctx.beginPath();ctx.arc(cx,cy,r*1.18,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill();
}

function drawFusion() {
  ctx.fillStyle='#06070b';ctx.fillRect(0,0,width,height); const cx=width*.5,cy=height*.5;
  const temp=valueFor('temperature',150), magnet=valueFor('magnetism',70)/100, speed=valueFor('speed',3), density=valueFor('density',55)/100, glow=valueFor('glow',80)/100;
  ctx.save();ctx.translate(cx,cy);
  ctx.strokeStyle=`rgba(70,150,255,${.15+glow*.25})`;ctx.lineWidth=2;
  for(let ring=0;ring<7;ring++){ctx.beginPath();for(let i=0;i<=100;i++){const a=i/100*Math.PI*2;const wobble=Math.sin(a*3+frame*.03*speed+ring)*10*magnet;const rx=180+ring*5+wobble,ry=75+ring*7;const x=Math.cos(a)*rx,y=Math.sin(a)*ry; i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()}
  for(let i=0;i<500*density;i++){const a=Math.random()*Math.PI*2;const rr=Math.random()*150;const x=Math.cos(a)*rr*(.9+Math.random()*.6),y=Math.sin(a)*rr*.45;ctx.fillStyle=i%10?`rgba(80,190,255,${.3+glow*.5})`:`rgba(255,235,170,.9)`;ctx.fillRect(cx+x-Math.cos(a)*80,cy+y,i%10?1:2,i%10?1:2)}
  ctx.restore();
}

function drawSolar() {
  stars();const cx=width*.5,cy=height*.5;const sp=valueFor('speed',1.2),size=valueFor('size',7),dist=valueFor('distance',54)/100,ecc=valueFor('eccentricity',15)/100;
  ctx.beginPath();ctx.arc(cx,cy,25,0,Math.PI*2);ctx.fillStyle='#ffad38';ctx.shadowBlur=35;ctx.shadowColor='#ff7b20';ctx.fill();ctx.shadowBlur=0;
  const colors=['#6fc5ff','#dda469','#dfdfce','#d86d50','#d9a66f','#72b6bd','#9d83df'];
  for(let i=0;i<7;i++){const orbit=55+i*38;const a=frame*.008*sp/(i*.25+1)+i*.8;const ex=1+ecc*.2;ctx.beginPath();ctx.ellipse(cx,cy,orbit*ex,orbit*(.55+ecc*.15),0,0,Math.PI*2);ctx.strokeStyle='rgba(150,150,170,.12)';ctx.stroke();const x=cx+Math.cos(a)*orbit*ex,y=cy+Math.sin(a)*orbit*(.55+ecc*.15);ctx.beginPath();ctx.arc(x,y,size*(.7+i*.04),0,Math.PI*2);ctx.fillStyle=colors[i];ctx.fill()}
}

function drawPendulum() {
  ctx.fillStyle='#09090c';ctx.fillRect(0,0,width,height);
  const g=valueFor('gravity',9.8), l1=valueFor('length1',120),l2=valueFor('length2',100),trail=valueFor('trail',65)/100;
  const cx=width*.5,cy=40,damping=valueFor('damping',1)*.0002;
  const t=frame*.025;
  let a1=1.2*Math.sin(t*Math.sqrt(g/l1*900)+.8),a2=1.8*Math.sin(t*1.7*Math.sqrt(g/l2*900));
  a1*=1-damping*frame;a2*=1-damping*frame;
  const x1=cx+l1*Math.sin(a1),y1=cy+l1*Math.cos(a1),x2=x1+l2*Math.sin(a2),y2=y1+l2*Math.cos(a2);
  ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  ctx.fillStyle='#f3f3f5';ctx.beginPath();ctx.arc(x1,y1,9,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x2,y2,12,0,Math.PI*2);ctx.fillStyle='#ff6250';ctx.shadowBlur=20;ctx.shadowColor='#ff6250';ctx.fill();ctx.shadowBlur=0;
  if(!window.trailPoints) window.trailPoints=[];window.trailPoints.push([x2,y2]);if(window.trailPoints.length>220*trail)window.trailPoints.shift();for(let i=1;i<window.trailPoints.length;i++){ctx.strokeStyle=`rgba(255,98,80,${i/window.trailPoints.length*.55})`;ctx.beginPath();ctx.moveTo(...window.trailPoints[i-1]);ctx.lineTo(...window.trailPoints[i]);ctx.stroke()}
}

function drawParticles() {
  ctx.fillStyle='rgba(7,7,10,.22)';ctx.fillRect(0,0,width,height);const cx=width*.5,cy=height*.5,speed=valueFor('speed',2),gravity=valueFor('gravity',50)/100,turb=valueFor('turbulence',30)/100,glow=valueFor('glow',70)/100;
  particles.forEach((p,i)=>{const dx=cx-p.x,dy=cy-p.y,d=Math.sqrt(dx*dx+dy*dy)||1;p.vx+=(dx/d)*.018*gravity;p.vy+=(dy/d)*.018*gravity;p.vx+=Math.sin(frame*.02+p.phase)*.04*turb;p.vy+=Math.cos(frame*.018+p.phase)*.04*turb;p.vx*=.995;p.vy*=.995;p.x+=p.vx*speed;p.y+=p.vy*speed;if(p.x<0||p.x>width)p.vx*=-1;if(p.y<0||p.y>height)p.vy*=-1;ctx.fillStyle=i%20?'rgba(190,130,255,.75)':'rgba(255,220,150,.95)';ctx.shadowBlur=i%20?4*glow:12*glow;ctx.shadowColor='#b47aff';ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()});ctx.shadowBlur=0;
}

function drawGeneric() {
  ctx.fillStyle='#08080b';ctx.fillRect(0,0,width,height);const cx=width*.5,cy=height*.5,size=valueFor('size',60)/100,speed=valueFor('speed',2),energy=valueFor('energy',65)/100,chaos=valueFor('chaos',30)/100,glow=valueFor('glow',70)/100;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(frame*.003*speed);
  for(let i=0;i<12;i++){ctx.rotate(Math.PI/6);ctx.beginPath();ctx.moveTo(30*size,0);ctx.quadraticCurveTo(120*size,55*chaos*Math.sin(frame*.02+i),190*size,0);ctx.quadraticCurveTo(120*size,-55*chaos*Math.cos(frame*.02+i),30*size,0);ctx.strokeStyle=`rgba(255,${90+i*8},54,${.2+glow*.5})`;ctx.lineWidth=1.5;ctx.shadowBlur=15*glow;ctx.shadowColor='#ff633f';ctx.stroke()}
  ctx.beginPath();ctx.arc(0,0,34*size*(.9+energy*.2),0,Math.PI*2);const g=ctx.createRadialGradient(0,0,5,0,0,45*size);g.addColorStop(0,'#fff2bf');g.addColorStop(.25,'#ff9d43');g.addColorStop(.7,'#ed3e24');g.addColorStop(1,'rgba(80,10,5,0)');ctx.fillStyle=g;ctx.fill();ctx.restore();
}

function animate(now) {
  if(!paused){frame++;if(scene==='blackhole')drawBlackHole();else if(scene==='fusion')drawFusion();else if(scene==='solar')drawSolar();else if(scene==='pendulum')drawPendulum();else if(scene==='particle')drawParticles();else drawGeneric();}
  fpsFrames++;if(now-fpsTime>500){document.getElementById('fpsCounter').textContent=Math.round(fpsFrames*1000/(now-fpsTime))+' FPS';fpsTime=now;fpsFrames=0}
  requestAnimationFrame(animate);
}

const form=document.getElementById('chatForm'),input=document.getElementById('promptInput');
form.addEventListener('submit',e=>{e.prevent.preventDefault;});
form.addEventListener('submit',e=>{e.preventDefault();if(input.value.trim()){parsePrompt(input.value.trim());input.value=''}});
document.querySelectorAll('[data-prompt]').forEach(btn=>btn.addEventListener('click',()=>parsePrompt(btn.dataset.prompt)));
document.getElementById('newChat').addEventListener('click',()=>{input.value='';input.focus();});
document.getElementById('pauseButton').addEventListener('click',e=>{paused=!paused;e.currentTarget.textContent=paused?'▶':'Ⅱ'});
document.getElementById('resetButton').addEventListener('click',()=>{frame=0;window.trailPoints=[];resetParticles(scene)});
document.getElementById('randomizeButton').addEventListener('click',()=>{controlsEl.querySelectorAll('input[type="range"]').forEach(input=>{const value=Math.random()*(+input.max-input.min)+ +input.min;const step=+input.step||1;input.value=Math.round(value/step)*step;input.dispatchEvent(new Event('input'))})});
document.getElementById('fullscreenButton').addEventListener('click',()=>{if(!document.fullscreenElement)document.querySelector('.stage-panel').requestFullscreen();else document.exitFullscreen()});
window.addEventListener('resize',resize);resize();parsePrompt('black hole');requestAnimationFrame(animate);
