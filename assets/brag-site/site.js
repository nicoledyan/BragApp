(() => {
  const deck = document.querySelector('[data-deck]');
  if (!deck) return;
  const stage = deck.querySelector('.deck-stage');
  const cards = [...deck.querySelectorAll('.deck-card')];
  const radios = [...deck.querySelectorAll('input[name="win-card"]')];
  const counter = deck.querySelector('[data-card-counter]');
  const status = deck.querySelector('[data-deck-status]');
  const next = deck.querySelector('[data-next]');
  const previous = deck.querySelector('[data-prev]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = Math.max(0, radios.findIndex(r => r.checked));
  let busy = false;
  let drag = null;
  let flight = null;
  let peeking = null;
  const N = cards.length;
  const mod = n => (n % N + N) % N;

  function restingTransform(depth) {
    const shifts = [[0,0,0,1],[3,7,1.5,.986],[7,14,-1.8,.972],[10,19,2.5,.958],[12,23,-3,.946]];
    const [x,y,angle,scale] = shifts[Math.min(depth, shifts.length-1)];
    return 'translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+scale+')';
  }

  function layOut({instant = false, announce = true} = {}) {
    // Actual cards occupy the layers, with the current one on top.
    peeking = null;
    cards.forEach((card,i) => {
      delete card.dataset.peek;
      const depth = mod(i-active);
      card.style.transition = instant || reduced.matches ? 'none' : '';
      card.style.transform = restingTransform(depth);
      card.style.zIndex = String(N-depth);
      card.dataset.depth = String(depth);
      card.setAttribute('aria-hidden', depth ? 'true' : 'false');
    });
    radios[active].checked = true;
    counter.textContent = (active+1)+' / '+N;
    if (announce) status.textContent = 'Example '+(active+1)+' of '+N+': '+cards[active].querySelector('.card-win').textContent;
  }

  function peek(step) {
    const target = mod(active+step);
    if (peeking===target) return;
    if (peeking!==null) {
      const former=cards[peeking], depth=mod(peeking-active);
      delete former.dataset.peek;
      former.style.transform=restingTransform(depth);
      former.style.zIndex=String(N-depth);
    }
    peeking=target;
    const preview=cards[target];
    cards[active].style.zIndex=String(N+3);
    preview.style.zIndex=String(N+2);
    preview.style.transform=restingTransform(1);
    preview.dataset.peek='true';
  }

  // Enhance only after the CSS-only carousel has a usable initial state.
  deck.classList.add('is-enhanced');
  stage.tabIndex = 0;
  stage.setAttribute('aria-label','Example wins. Swipe left or right, or use arrow keys.');
  layOut({instant:true,announce:false});
  requestAnimationFrame(() => cards.forEach(c => c.style.transition=''));

  async function turn(step) {
    if (!step || busy) return;
    const old = cards[active];
    const nextIndex = mod(active+step);
    if (reduced.matches || !old.animate) {
      active = nextIndex;
      layOut({instant:true});
      return;
    }
    busy = true;
    peek(step);
    deck.classList.add('is-turning');
    const dir = step > 0 ? -1 : 1;
    const arm = Math.min(stage.clientWidth * .65, 300);
    const from = old.style.transform || restingTransform(0);
    const exit = 'translate3d('+dir*arm+'px,-10px,0) rotate('+dir*9+'deg) scale(.985)';
    old.style.transition='none';
    // Follow the finger immediately during a drag; on release the card has a
    // deliberate, gently decelerating glide rather than snapping away.
    flight = old.animate([{transform:from},{transform:exit}],{
      duration:580,easing:'cubic-bezier(.35,.04,.27,1)',fill:'forwards'
    });
    try { await flight.finished; } catch (_) {}
    old.style.transform=exit;
    flight.cancel(); flight=null;
    // Lower the outgoing card behind the newly revealed card and slide it in.
    active = nextIndex;
    old.getBoundingClientRect();
    layOut();
    const rest=restingTransform(mod(cards.indexOf(old)-active));
    old.style.transition='none';
    old.style.transform=rest;
    flight=old.animate([
      {transform:exit,offset:0},
      {transform:'translate3d('+dir*(arm*.32)+'px,23px,0) rotate('+dir*3+'deg) scale(.96)',offset:.60},
      {transform:rest,offset:1}
    ],{
      duration:860,easing:'cubic-bezier(.34,.03,.25,1)',fill:'both'
    });
    try { await flight.finished; } catch (_) {}
    flight.cancel(); flight=null;
    old.style.transition='';
    busy=false;
    deck.classList.remove('is-turning');
  }

  next.addEventListener('click',() => turn(1));
  previous.addEventListener('click',() => turn(-1));
  stage.addEventListener('keydown',e => {
    if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
      e.preventDefault();
      turn(e.key==='ArrowRight'?1:-1);
    }
  });
  // The native radio state also remains usable for keyboard and no-motion changes.
  radios.forEach((r,i)=>r.addEventListener('change',()=>{
    if (r.checked && i!==active&&!busy) {
      if (mod(i-active)===1) turn(1);
      else if (mod(active-i)===1) turn(-1);
      else { active=i;layOut({instant:true}); }
    }
  }));

  stage.addEventListener('pointerdown',e=>{
    if (busy||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0)) return;
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,mode:null,start:performance.now()};
  });
  stage.addEventListener('pointermove',e=>{
    if (!drag||drag.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (!drag.mode && Math.max(Math.abs(dx),Math.abs(dy))>8) {
      drag.mode=Math.abs(dx)>Math.abs(dy)*1.15?'horizontal':'vertical';
      if (drag.mode==='horizontal') {
        stage.setPointerCapture(e.pointerId);
        stage.classList.add('is-dragging');
        cards[active].style.transition='none';
      }
    }
    if (drag.mode!=='horizontal') return;
    drag.dx=dx;
    if (reduced.matches) return;
    if (Math.abs(dx)>8) peek(dx<0?1:-1);
    const travel=Math.min(stage.clientWidth*.55,Math.max(-stage.clientWidth*.55,dx*.88));
    cards[active].style.transform='translate3d('+travel+'px,'+(-Math.min(Math.abs(travel)*.035,8))+'px,0) rotate('+(travel*.035)+'deg) scale(.99)';
  });
  function finishDrag(e,canceled=false) {
    if (!drag||drag.id!==e.pointerId) return;
    const movement=drag;
    drag=null;
    stage.classList.remove('is-dragging');
    if (stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    if (movement.mode!=='horizontal') return;
    const threshold=Math.min(78,stage.clientWidth*.2);
    const isFlick=Math.abs(movement.dx)>30 && Math.abs(movement.dx)/(performance.now()-movement.start)>.6;
    if (!canceled&&(Math.abs(movement.dx)>=threshold||isFlick)) turn(movement.dx<0?1:-1);
    else layOut({announce:false});
  }
  stage.addEventListener('pointerup',e=>finishDrag(e));
  stage.addEventListener('pointercancel',e=>finishDrag(e,true));
  stage.addEventListener('lostpointercapture',e=>finishDrag(e,true));
  stage.addEventListener('dragstart',e=>e.preventDefault());
})();
(() => {
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const notes=document.querySelector('.career-example');
  if(notes&&'IntersectionObserver' in window&&!reduced.matches){
    const io=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){notes.classList.add('reveal-notes');io.disconnect();}},{threshold:.45});
    io.observe(notes);
  }
  const post=document.querySelector('#post');
  const header=document.querySelector('.site-header');
  const progress=()=>{
    if(!post||getComputedStyle(post).display==='none'){header.style.setProperty('--reading','0%');return;}
    const top=post.getBoundingClientRect().top+scrollY-header.offsetHeight;
    const distance=Math.max(1,post.offsetHeight-innerHeight+header.offsetHeight);
    header.style.setProperty('--reading',Math.max(0,Math.min(100,(scrollY-top)/distance*100))+'%');
  };
  let ticking=false;
  addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(()=>{progress();ticking=false;});}},{passive:true});
  addEventListener('hashchange',()=>{requestAnimationFrame(progress);});
  addEventListener('resize',progress);progress();
})();

// Mobile reviews use the browser's native swipe and scroll snapping.
(() => {
  const track = document.querySelector('#review-carousel');
  if (!track) return;
  const cards = [...track.querySelectorAll('.review-card')];
  const controls = document.querySelector('.review-controls');
  const previous = controls.querySelector('[data-review-prev]');
  const next = controls.querySelector('[data-review-next]');
  const counter = controls.querySelector('[data-review-counter]');
  const mobile = matchMedia('(max-width: 767px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;

  function sync() {
    if (!mobile.matches) return;
    const step = cards[1].offsetLeft - cards[0].offsetLeft;
    active = Math.max(0, Math.min(cards.length - 1, Math.round(track.scrollLeft / step)));
    const position = `${active + 1} / ${cards.length}`;
    if (counter.textContent !== position) counter.textContent = position;
    previous.disabled = active === 0;
    next.disabled = active === cards.length - 1;
  }

  function goTo(index) {
    if (index < 0 || index >= cards.length) return;
    track.scrollTo({left: cards[index].offsetLeft - cards[0].offsetLeft, behavior: reduced.matches ? 'instant' : 'smooth'});
  }

  function layout() {
    controls.hidden = !mobile.matches;
    if (mobile.matches) {
      track.tabIndex = 0;
      sync();
    } else {
      track.removeAttribute('tabindex');
    }
  }

  previous.addEventListener('click', () => goTo(active - 1));
  next.addEventListener('click', () => goTo(active + 1));
  track.addEventListener('keydown', event => {
    if (event.target !== track || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    goTo(active + (event.key === 'ArrowRight' ? 1 : -1));
  });
  track.addEventListener('scroll', sync, {passive: true});
  mobile.addEventListener('change', layout);
  layout();
})();

// Preserve the previous homepage section URLs after splitting into real pages.
(() => {
  if(document.body.dataset.page!=='home')return;
  const legacy={'#features':'/features/','#pricing':'/pricing/','#how':'/features/','#collection':'/features/#bag-heading','#guides':'/blog/#guides-heading'};
  const redirect=()=>{const target=legacy[location.hash];if(target)location.replace(target);};
  addEventListener('hashchange',redirect);redirect();
})();
