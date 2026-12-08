/* حركة الواجهة: ظهور تدريجي + شريط تقدم القراءة. لو المتصفح مش داعم، الصفحة تفضل زي ما هي. */
(function(){
  var d=document,rm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!rm) d.documentElement.classList.add('motion');
  function reveal(){
    var els=d.querySelectorAll('.reveal:not(.in)');
    if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('in')});return}
    var io=new IntersectionObserver(function(es){
      es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}})
    },{rootMargin:'0px 0px -8% 0px',threshold:.08});
    els.forEach(function(e,i){if(!e.style.getPropertyValue('--i'))e.style.setProperty('--i',String(Math.min(i,6)));io.observe(e)});
  }
  function readbar(){
    if(!d.querySelector('.lesson-page,[data-readbar]'))return;
    var b=d.createElement('div');b.className='readbar';d.body.appendChild(b);
    function upd(){
      var h=d.documentElement.scrollHeight-window.innerHeight;
      b.style.width=(h>0?Math.min(100,Math.max(0,(window.scrollY/h)*100)):0)+'%';
    }
    addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd,{passive:true});upd();
  }
  function init(){reveal();readbar()}
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})();

/* ===== أدوات حركة إضافية ===== */
(function(){
  var d=document,rm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.akSkeleton=function(el,rows,cls){
    if(!el)return;var n=rows||3,out='';
    for(var i=0;i<n;i++)out+='<div class="sk '+(cls||'card')+'"></div>';
    el.innerHTML=out;
  };
  window.akPop=function(el){
    if(!el||rm)return;
    el.classList.remove('ak-pop');void el.offsetWidth;el.classList.add('ak-pop');
    setTimeout(function(){el.classList.remove('ak-pop')},600);
  };
})();
