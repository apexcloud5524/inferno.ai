const canvas = document.querySelector('#playground');
const ctx = canvas.getContext('2d');
const controlsEl = document.querySelector('#controls');
const titleEl = document.querySelector('#experimentTitle');
const objectNameEl = document.querySelector('#objectName');
const objectDescriptionEl = document.querySelector('#objectDescription');
const telemetryEl = document.querySelector('#telemetry');
const controlsView = document.querySelector('#controlsView');
const learnView = document.querySelector('#learnView');
const select = document.querySelector('#sceneSelect');

const scenes = {
  blackhole: {
    title: 'Black hole accretion', description: 'Matter spirals inward under gravity. Click to add matter.',
    controls: [['Mass','mass',12,1,30,1,'M☉'],['Gravity strength','gravity',70,10,100,1,'%'],['Disk speed','speed',1,0.2,3,0.1,'×'],['Disk glow','glow',75,15,100,1,'%'],['Spin','spin',4,0,10,0.1,'/10']],
    learn: `<h2>Black holes & accretion</h2><p>A black hole is a region where gravity is so strong that, inside the event horizon, not even light can escape. The bright disk shown here is hot matter orbiting <em>outside</em> the horizon.</p><div class="lesson"><b>Why does matter spiral in?</b><p>Gas and dust orbit at different speeds, collide, and exchange angular momentum. Some material loses orbital energy and drifts inward while the disk heats and glows.</p></div><div class="lesson"><b>Gravitational lensing</b><p>Mass curves spacetime, bending the paths of light. The bright arcs in this illustration suggest lensing; they are artistic, not a ray-traced prediction.</p></div><p class="formula">Schwarzschild radius: Rₛ = 2GM / c²</p><p>For a non-rotating black hole, every solar mass adds about 2.953 km to Rₛ. This simplified playground uses a Newtonian particle model plus an illustrative horizon—not a full general-relativity simulation.</p>`,
  },
  projectile: {
    title: 'Projectile motion', description: 'Launch a projectile and explore its trajectory.',
    controls: [['Launch speed','launchSpeed',45,5,100,1,'m/s'],['Launch angle','launchAngle',45,5,85,1,'°'],['Gravity','projectileGravity',9.8,1,20,0.1,'m/s²'],['Air resistance','drag',0,0,80,1,'%']],
    learn: `<h2>Projectile motion</h2><p>Ignoring air resistance, horizontal velocity stays constant while gravity accelerates the projectile downward.</p><div class="lesson"><b>Equations</b><p>x = v₀ cos(θ)t<br>y = v₀ sin(θ)t − ½gt²</p></div><p>Try changing launch angle and speed. The model includes an optional simplified drag control.</p>`,
  },
  orbital: {
    title: 'Orbital mechanics', description: 'Change gravity and orbital speed to reshape the orbit.',
    controls: [['Central mass','orbitMass',100,20,200,1,'%'],['Orbital speed','orbitSpeed',100,20,180,1,'%'],['Orbit radius','orbitRadius',120,65,190,1,'px'],['Gravity','orbitGravity',100,20,180,1,'%']],
    learn: `<h2>Orbital mechanics</h2><p>An orbit is continuous free-fall: a body's sideways velocity keeps it missing the central object as gravity curves its path.</p><div class="lesson"><b>Circular orbital speed</b><p>v = √(GM/r). Increasing central mass or decreasing orbital radius raises the speed needed for a circular orbit.</p></div><p>Change orbital speed to see the path become more circular, elliptical, or unbound.</p>`,
  },
  airfoil: {
    title: 'Airfoil lift', description: 'Explore how speed, wing area, and angle affect lift.',
    controls: [['Angle of attack','angleAttack',8,-5,25,1,'°'],['Air speed','airSpeed',45,10,120,1,'m/s'],['Air density','airDensity',1.225,0.5,2,0.025,'kg/m³'],['Wing area','wingArea',12,2,40,1,'m²']],
    learn: `<h2>Airfoil lift</h2><p>A wing deflects airflow and creates a pressure distribution. Its lift depends strongly on speed, air density, wing area, and angle of attack.</p><div class="lesson"><b>Lift equation</b><p>L = ½ρv²SC<sub>L</sub></p></div><p>This simplified illustration estimates lift with an approximate coefficient. Real airfoil performance depends on shape, Reynolds number, and flow separation.</p>`,
  },
  fusion: {
    title: 'Fusion reactor', description: 'A stylized plasma and magnetic confinement visualization.',
    controls: [['Temperature','temperature',150,20,300,1,'MK'],['Magnetic field','magnetism',70,10,100,1,'T'],['Plasma speed','speed',2,0.2,5,0.1,'×'],['Plasma density','density',55,10,100,1,'%'],['Glow','glow',80,15,100,1,'%']],
    learn: `<h2>Fusion reactor</h2><p>Fusion joins light atomic nuclei and can release energy. Experimental tokamaks use strong magnetic fields to confine hot plasma away from reactor walls.</p><div class="lesson"><b>What the scene shows</b><p>Magnetic field lines and moving plasma are visual metaphors, not a reactor design or a plasma-physics solver.</p></div>`,
  },
  pendulum: {
    title: 'Double pendulum', description: 'Two linked arms create sensitive, chaotic motion.',
    controls: [['Gravity','pendulumGravity',9.8,1,20,0.1,'m/s²'],['First arm length','length1',120,50,180,1,'px'],['Second arm length','length2',100,50,160,1,'px'],['Damping','damping',0.4,0,3,0.1,'×'],['Trail length','trail',70,10,100,1,'%']],
    learn: `<h2>Double pendulum</h2><p>A double pendulum is a simple example of a deterministic chaotic system. Tiny changes in starting conditions can lead to very different motion.</p><div class="lesson"><b>Try it</b><p>Change arm lengths or gravity and compare the evolving colored trail. This visualization uses a lightweight approximate motion model.</p></div>`,
  },
  particles: {
    title: 'Particle field', description: 'Explore emergent motion from many interacting particles.',
    controls: [['Particle count','particleCount',140,20,320,10,''],['Speed','speed',2,0.2,5,0.1,'×'],['Attraction','attraction',50,0,100,1,'%'],['Turbulence','turbulence',35,0,100,1,'%'],['Glow','glow',70,15,100,1,'%']],
    learn: `<h2>Particle field</h2><p>Each dot follows simple local rules. Together they create patterns that are easier to recognize at the group level than to predict from any one particle.</p>`,
  },
};

let scene = 'blackhole';
let paused = false;
let w = 0, h = 0, dpr = 1, frame = 0;
let lastStamp = 0, fpsFrames = 0, fpsStart = performance.now();
let matter = [];
let orbitAngle = 0;
let projectileTime = 0;
let trail = [];

function param(key, fallback) {
  const el = controlsEl.querySelector(`[data-key="${key}"]`);
  return el ? Number(el.value) : fallback;
}
function resize() {
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = Math.max(1, rect.width); h = Math.max(1, rect.height);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function addControl([label,key,value,min,max,step,unit]) {
  const row = document.createElement('div'); row.className = 'control';
  row.innerHTML = `<div class="control-top"><label for="param-${key}">${label}</label><output>${value}${unit ? ` ${unit}` : ''}</output></div><input id="param-${key}" type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${value}">`;
  const input = row.querySelector('input');
  const update = () => {
    const pct = ((Number(input.value) - min) / (max-min)) * 100;
    input.style.setProperty('--fill', `${pct}%`);
    row.querySelector('output').textContent = `${input.value}${unit ? ` ${unit}` : ''}`;
    updateTelemetry();
  };
  input.addEventListener('input', update); update(); controlsEl.appendChild(row);
}
function renderTelemetry() {
  if (scene !== 'blackhole') { telemetryEl.hidden = true; telemetryEl.innerHTML = ''; return; }
  telemetryEl.hidden = false;
  telemetryEl.innerHTML = `<h3>LIVE TELEMETRY <span class="idealized">IDEALIZED</span></h3>
    <div class="telemetry-row"><span>Schwarzschild radius</span><strong id="rsValue">—</strong></div>
    <div class="telemetry-row"><span>Photon sphere radius</span><strong id="photonValue">—</strong></div>
    <div class="telemetry-row"><span>Photon-orbit speed*</span><strong id="speedValue">—</strong></div>
    <p class="telemetry-note">*Schwarzschild model. Spin changes the illustration only; it is not included in these estimates.</p>`;
  updateTelemetry();
}
function updateTelemetry() {
  if(scene !== 'blackhole') return;
  const mass = param('mass',12);
  const rs = 2.95325008 * mass;
  const rsEl = document.querySelector('#rsValue');
  const photonEl = document.querySelector('#photonValue');
  const speedEl = document.querySelector('#speedValue');
  if(rsEl) rsEl.textContent = `${rs.toFixed(2)} km`;
  if(photonEl) photonEl.textContent = `${(1.5 * rs).toFixed(2)} km`;
  if(speedEl) speedEl.textContent = `${Math.round(299792.458 / Math.sqrt(3)).toLocaleString()} km/s`;
}
function renderScene(key, reset=true) {
  scene = scenes[key] ? key : 'blackhole';
  select.value = scene;
  const cfg = scenes[scene];
  titleEl.textContent = cfg.title;
  objectNameEl.textContent = cfg.title;
  objectDescriptionEl.textContent = cfg.description;
  controlsEl.replaceChildren();
  cfg.controls.forEach(addControl);
  learnView.innerHTML = cfg.learn;
  renderTelemetry();
  document.querySelectorAll('.history-item').forEach(button => button.classList.toggle('active', button.dataset.scene === scene));
  if(reset) resetSimulation();
}
function setTab(tab) {
  const learning = tab === 'learn';
  controlsView.hidden = learning;
  learnView.hidden = !learning;
  document.querySelector('#controlsTab').classList.toggle('active', !learning);
  document.querySelector('#learnTab').classList.toggle('active', learning);
  document.querySelector('#controlsTab').setAttribute('aria-selected', String(!learning));
  document.querySelector('#learnTab').setAttribute('aria-selected', String(learning));
}
function seedMatter(count=230) {
  matter = [];
  for(let i=0;i<count;i++) {
    const angle=Math.random()*Math.PI*2;
    const radius=58+Math.random()*Math.max(80,Math.min(w,h)*.42);
    matter.push({x:Math.cos(angle)*radius,y:Math.sin(angle)*radius*.40,
      vx:-Math.sin(angle)*(0.35+Math.random()*.55),vy:Math.cos(angle)*(0.35+Math.random()*.55),
      size:.6+Math.random()*1.7,hue:Math.random()});
  }
}
function resetSimulation() {
  frame=0; orbitAngle=0; projectileTime=0; trail=[];
  if(scene==='blackhole'||scene==='fusion'||scene==='particles') seedMatter(scene==='particles'?param('particleCount',140):230);
  if(scene==='pendulum') trail=[];
}
function drawBackground() {
  ctx.fillStyle='#07080d';ctx.fillRect(0,0,w,h);
  for(let i=0;i<105;i++) {
    const x=(i*157.31%w), y=(i*i*19.73%h);
    const shimmer=.2+((Math.sin(frame*.018+i)+1)*.12);
    ctx.fillStyle=`rgba(210,220,255,${shimmer})`;ctx.fillRect(x,y,i%9===0?1.5:1,i%9===0?1.5:1);
  }
}
function respawnMatter(p) {
  const a=Math.random()*Math.PI*2,r=Math.max(w,h)*(.35+Math.random()*.2);
  p.x=Math.cos(a)*r;p.y=Math.sin(a)*r*.42;
  p.vx=-Math.sin(a)*(.5+Math.random()*.7);p.vy=Math.cos(a)*(.5+Math.random()*.7);
}
function drawBlackHole(dt) {
  drawBackground();
  const cx=w*.5,cy=h*.5,mass=param('mass',12),gravity=param('gravity',70)/70;
  const speed=param('speed',1),glow=param('glow',75)/100,spin=param('spin',4);
  const horizon=22+mass*1.05;
  // Matter uses a softened inverse-square gravitational acceleration and is removed at the horizon.
  const mu=(0.045+mass*.006)*gravity;
  matter.forEach(p=>{
    const r2=p.x*p.x+p.y*p.y+120,r=Math.sqrt(r2);
    const accel=mu/r2;
    p.vx-=p.x/r*accel*dt*60*speed;
    p.vy-=p.y/r*accel*dt*60*speed;
    p.x+=p.vx*dt*60*speed;p.y+=p.vy*dt*60*speed;
    const radius=Math.hypot(p.x,p.y);
    if(radius<horizon || radius>Math.max(w,h)*.85) { respawnMatter(p); return; }
    const diskY=cy+p.y*.43;
    const fade=Math.min(1,Math.max(.18,1-radius/(Math.max(w,h)*.9)));
    const hue=24+Math.round(p.hue*27);
    ctx.beginPath();ctx.arc(cx+p.x,diskY,p.size,0,Math.PI*2);
    ctx.fillStyle=`hsla(${hue},100%,${58+p.hue*25}%,${fade})`;
    ctx.shadowColor=`hsla(${hue},100%,60%,${glow})`;ctx.shadowBlur=3+glow*9;ctx.fill();ctx.shadowBlur=0;
  });
  // Luminous, flattened accretion-disk arcs rotate around the dark center.
  ctx.save();ctx.translate(cx,cy);ctx.rotate(frame*.0015*spin);
  for(let band=0;band<10;band++) {
    const rx=horizon*(1.55+band*.19), ry=rx*.37;
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,Math.PI*.08,Math.PI*1.9);
    ctx.strokeStyle=`rgba(255,${105+band*10},${35+band*7},${glow*(.025+band*.004)})`;
    ctx.lineWidth=2+glow*3;ctx.shadowBlur=12*glow;ctx.shadowColor='#ff743c';ctx.stroke();
  }
  ctx.restore();ctx.shadowBlur=0;
  // A subtle lensing halo and dark event-horizon silhouette.
  const halo=ctx.createRadialGradient(cx,cy,horizon*.8,cx,cy,horizon*2.7);
  halo.addColorStop(0,'rgba(0,0,0,1)');halo.addColorStop(.52,'rgba(0,0,0,1)');halo.addColorStop(.64,`rgba(255,144,61,${glow*.52})`);halo.addColorStop(.75,'rgba(255,92,35,.1)');halo.addColorStop(1,'rgba(0,0,0,0)');
  ctx.beginPath();ctx.arc(cx,cy,horizon*2.7,0,Math.PI*2);ctx.fillStyle=halo;ctx.fill();
  ctx.beginPath();ctx.arc(cx,cy,horizon,0,Math.PI*2);ctx.fillStyle='#010102';ctx.fill();
  ctx.strokeStyle=`rgba(255,183,116,${glow*.88})`;ctx.lineWidth=1.5;ctx.shadowBlur=20*glow;ctx.shadowColor='#ff8b49';ctx.stroke();ctx.shadowBlur=0;
  ctx.fillStyle='rgba(255,255,255,.62)';ctx.font='11px system-ui';ctx.fillText('EVENT HORIZON · schematic',cx+horizon+12,cy-horizon-6);
}
function drawProjectile(dt) {
  drawBackground();const v=param('launchSpeed',45),deg=param('launchAngle',45),g=param('projectileGravity',9.8),drag=param('drag',0)/100;
  const a=deg*Math.PI/180,flight=2*v*Math.sin(a)/g,range=v*Math.cos(a)*flight,maxHeight=v*v*Math.sin(a)**2/(2*g);
  const scale=Math.min((w-100)/Math.max(range,1),(h-110)/Math.max(maxHeight,1));const ox=48,oy=h-48;
  ctx.strokeStyle='rgba(190,200,220,.13)';for(let x=ox;x<w;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=oy;y>0;y-=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
  ctx.strokeStyle='rgba(255,131,75,.8)';ctx.lineWidth=2;ctx.beginPath();
  for(let i=0;i<=120;i++){const t=flight*i/120,x=ox+v*Math.cos(a)*t*scale,y=oy-(v*Math.sin(a)*t-.5*g*t*t)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
  projectileTime+=dt*(1-drag*.65);if(projectileTime>flight)projectileTime=0;
  const t=projectileTime,x=ox+v*Math.cos(a)*t*scale,y=oy-(v*Math.sin(a)*t-.5*g*t*t)*scale;
  ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fillStyle='#ffc06b';ctx.shadowBlur=18;ctx.shadowColor='#ff6b39';ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#c9cad2';ctx.font='12px system-ui';ctx.fillText(`Ideal range: ${range.toFixed(1)} m`,16,24);
}
function drawOrbital(dt) {
  drawBackground();const cx=w*.5,cy=h*.5;
  const radius=param('orbitRadius',120),mass=param('orbitMass',100)/100,speed=param('orbitSpeed',100)/100,gravity=param('orbitGravity',100)/100;
  const r=Math.min(radius,Math.min(w,h)*.39);const omega=.025*speed*Math.sqrt(Math.max(.15,mass*gravity));orbitAngle+=dt*60*omega;
  ctx.beginPath();ctx.ellipse(cx,cy,r,r*.66,0,0,Math.PI*2);ctx.strokeStyle='rgba(150,170,205,.27)';ctx.setLineDash([4,7]);ctx.stroke();ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(cx,cy,20+mass*.08,0,Math.PI*2);ctx.fillStyle='#ffc16a';ctx.shadowColor='#ff8f3c';ctx.shadowBlur=30;ctx.fill();ctx.shadowBlur=0;
  const x=cx+Math.cos(orbitAngle)*r,y=cy+Math.sin(orbitAngle)*r*.66;
  ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fillStyle='#80caff';ctx.shadowColor='#58aaff';ctx.shadowBlur=15;ctx.fill();ctx.shadowBlur=0;
  ctx.fillStyle='#bbb';ctx.font='12px system-ui';ctx.fillText('Change orbital speed to compare bound and escaping motion',16,24);
}
function drawAirfoil() {
  drawBackground();const angle=param('angleAttack',8),speed=param('airSpeed',45),density=param('airDensity',1.225),area=param('wingArea',12);
  const cx=w*.52,cy=h*.53,tilt=Math.atan(angle/38),cl=Math.max(-.15,Math.min(1.5,.18+angle*.075)),lift=.5*density*speed*speed*area*cl;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(-tilt);
  for(let i=-5;i<=5;i++){const y=i*25,phase=frame*.035+i*.55;ctx.beginPath();ctx.moveTo(-w*.43,y);ctx.bezierCurveTo(-w*.2,y-17,w*.12,y-17,w*.43,y);ctx.strokeStyle=`rgba(92,174,255,${.18+Math.min(speed/180,.35)})`;ctx.lineWidth=1.4;ctx.stroke();ctx.beginPath();ctx.arc(-w*.32+((frame*speed*.18+i*47)%(w*.64)),y+Math.sin(phase)*5,2,0,Math.PI*2);ctx.fillStyle='rgba(137,207,255,.8)';ctx.fill()}
  ctx.beginPath();ctx.moveTo(-90,0);ctx.quadraticCurveTo(10,-22,105,-2);ctx.quadraticCurveTo(22,9,-90,0);ctx.closePath();ctx.fillStyle='#ff9a55';ctx.shadowBlur=24;ctx.shadowColor='#ff673f';ctx.fill();ctx.restore();ctx.shadowBlur=0;
  ctx.strokeStyle='#ffb15a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx+140,cy);ctx.lineTo(cx+140,cy-70);ctx.stroke();ctx.fillStyle='#ffb15a';ctx.font='12px system-ui';ctx.fillText(`Approx. lift: ${Math.round(lift).toLocaleString()} N`,16,24);
}
function drawFusion(dt) {
  ctx.fillStyle='#050910';ctx.fillRect(0,0,w,h);const cx=w*.5,cy=h*.5,mag=param('magnetism',70)/100,speed=param('speed',2),glow=param('glow',80)/100,density=param('density',55)/100;
  ctx.save();ctx.translate(cx,cy);
  for(let ring=0;ring<7;ring++){ctx.beginPath();for(let i=0;i<=120;i++){const a=i/120*Math.PI*2,rx=90+ring*8+Math.sin(a*3+frame*.025*speed)*12*mag,ry=38+ring*5,x=Math.cos(a)*rx,y=Math.sin(a)*ry;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.strokeStyle=`rgba(77,156,255,${.12+glow*.19})`;ctx.lineWidth=1.5;ctx.stroke()}
  matter.forEach((p,i)=>{const a=Math.atan2(p.y,p.x)+dt*speed*(.012+i%3*.002),r=Math.hypot(p.x,p.y);p.x=Math.cos(a)*r;p.y=Math.sin(a)*r*.45;ctx.fillStyle=i%8?'rgba(75,190,255,.7)':'rgba(255,225,155,.95)';ctx.beginPath();ctx.arc(p.x,p.y,p.size+1,0,Math.PI*2);ctx.fill()});
  const g=ctx.createRadialGradient(0,0,2,0,0,70);g.addColorStop(0,'#fff5ce');g.addColorStop(.25,'#ffb45c');g.addColorStop(1,'rgba(255,88,45,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,70,0,Math.PI*2);ctx.fill();ctx.restore();
}
function drawPendulum() {
  ctx.fillStyle='#08090d';ctx.fillRect(0,0,w,h);const g=param('pendulumGravity',9.8),l1=param('length1',120),l2=param('length2',100),damp=param('damping',.4);
  const cx=w*.5,cy=35,t=frame*.022*Math.sqrt(g/9.8),a1=1.05*Math.sin(t)*Math.exp(-damp*frame*.0005),a2=1.1*Math.sin(t*1.57+1)*Math.exp(-damp*frame*.00025);
  const x1=cx+l1*Math.sin(a1),y1=cy+l1*Math.cos(a1),x2=x1+l2*Math.sin(a2),y2=y1+l2*Math.cos(a2);
  trail.push([x2,y2]);const maxTrail=Math.round(60+param('trail',70)*2);if(trail.length>maxTrail)trail.shift();
  for(let i=1;i<trail.length;i++){ctx.beginPath();ctx.moveTo(...trail[i-1]);ctx.lineTo(...trail[i]);ctx.strokeStyle=`rgba(255,100,82,${i/trail.length*.5})`;ctx.stroke()}
  ctx.strokeStyle='rgba(255,255,255,.3)';ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  [[cx,cy,4,'#aaa'],[x1,y1,9,'#eee'],[x2,y2,12,'#ff6250']].forEach(([x,y,r,c])=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()});
}
function drawParticles(dt) {
  ctx.fillStyle='rgba(7,7,10,.24)';ctx.fillRect(0,0,w,h);const cx=w*.5,cy=h*.5,speed=param('speed',2),pull=param('attraction',50)/100,turb=param('turbulence',35)/100,glow=param('glow',70)/100;
  matter.forEach((p,i)=>{const dx=cx-p.x,dy=cy-p.y,d=Math.hypot(dx,dy)||1;p.vx+=dx/d*.018*pull+Math.sin(frame*.02+i)*.035*turb;p.vy+=dy/d*.018*pull+Math.cos(frame*.018+i)*.035*turb;p.vx*=.995;p.vy*=.995;p.x+=p.vx*speed*dt*60;p.y+=p.vy*speed*dt*60;if(p.x<0||p.x>w)p.vx*=-1;if(p.y<0||p.y>h)p.vy*=-1;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fillStyle=i%12?'rgba(190,130,255,.8)':'#ffe6a4';ctx.shadowBlur=10*glow;ctx.shadowColor='#b47aff';ctx.fill()});ctx.shadowBlur=0;
}
function render(now) {
  const dt=Math.min(.04,(now-lastStamp)/1000||1/60);lastStamp=now;
  if(!paused){frame++;if(scene==='blackhole')drawBlackHole(dt);else if(scene==='projectile')drawProjectile(dt);else if(scene==='orbital')drawOrbital(dt);else if(scene==='airfoil')drawAirfoil();else if(scene==='fusion')drawFusion(dt);else if(scene==='pendulum')drawPendulum();else drawParticles(dt);}
  fpsFrames++;if(now-fpsStart>600){document.querySelector('#fpsCounter').textContent=`${Math.round(fpsFrames*1000/(now-fpsStart))} FPS`;fpsFrames=0;fpsStart=now;}
  requestAnimationFrame(render);
}

select.addEventListener('change',()=>{setTab('controls');renderScene(select.value)});
document.querySelectorAll('.history-item').forEach(button=>button.addEventListener('click',()=>{setTab('controls');renderScene(button.dataset.scene)}));
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{document.querySelector('#promptInput').value=button.dataset.prompt;document.querySelector('#chatForm').requestSubmit()}));
document.querySelector('#chatForm').addEventListener('submit',event=>{
  event.preventDefault();const text=document.querySelector('#promptInput').value.trim().toLowerCase();if(!text)return;
  let key='blackhole';
  if(/projectile|cannon|trajectory|throw/.test(text))key='projectile';
  else if(/orbit|planet|solar|satellite|moon/.test(text))key='orbital';
  else if(/airfoil|wing|lift|aerodynamic|plane/.test(text))key='airfoil';
  else if(/fusion|reactor|plasma|tokamak/.test(text))key='fusion';
  else if(/pendulum|swing/.test(text))key='pendulum';
  else if(/particle|atom|electron|quantum/.test(text))key='particles';
  else if(/black hole|singularity|accretion|gravity well/.test(text))key='blackhole';
  setTab('controls');renderScene(key);document.querySelector('#promptInput').value='';
});
document.querySelector('#controlsTab').addEventListener('click',()=>setTab('controls'));
document.querySelector('#learnTab').addEventListener('click',()=>setTab('learn'));
document.querySelector('#newChat').addEventListener('click',()=>{document.querySelector('#promptInput').value='';document.querySelector('#promptInput').focus()});
document.querySelector('#pauseButton').addEventListener('click',event=>{paused=!paused;event.currentTarget.textContent=paused?'▶':'Ⅱ';event.currentTarget.title=paused?'Resume simulation':'Pause simulation';document.querySelector('#runState').textContent=paused?'PAUSED':'LIVE'});
document.querySelector('#resetButton').addEventListener('click',resetSimulation);
document.querySelector('#randomizeButton').addEventListener('click',()=>{controlsEl.querySelectorAll('input[type="range"]').forEach(input=>{const min=Number(input.min),max=Number(input.max),step=Number(input.step)||1;input.value=Math.round((min+Math.random()*(max-min))/step)*step;input.dispatchEvent(new Event('input',{bubbles:true}))})});
document.querySelector('#fullscreenButton').addEventListener('click',async()=>{try{if(!document.fullscreenElement)await document.querySelector('.stage-panel').requestFullscreen();else await document.exitFullscreen();resize()}catch(error){console.warn('Fullscreen unavailable',error)}});
canvas.addEventListener('pointerdown',event=>{if(scene!=='blackhole')return;const rect=canvas.getBoundingClientRect(),cx=w/2,cy=h/2,x=event.clientX-rect.left-cx,y=(event.clientY-rect.top-cy)/.43;const angle=Math.atan2(y,x),r=Math.max(65,Math.hypot(x,y));matter.push({x:Math.cos(angle)*r,y:Math.sin(angle)*r,vx:-Math.sin(angle)*1.5,vy:Math.cos(angle)*1.5,size:2,hue:.2})});
window.addEventListener('resize',()=>{resize();if(scene==='blackhole'||scene==='particles')seedMatter(scene==='particles'?param('particleCount',140):230)});
resize();renderScene('blackhole');requestAnimationFrame(render);
