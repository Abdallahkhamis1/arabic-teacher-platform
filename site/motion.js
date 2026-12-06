(function(){
if(window.matchMedia('(prefers-reduced-motion:reduce)').matches){document.documentElement.classList.add('rvfail');return}
var pb=document.querySelector('.progress');
if(pb){var t=false;addEventListener('scroll',function(){if(t)return;t=true;requestAnimationFrame(function(){var h=document.documentElement.scrollHeight-innerHeight;pb.style.transform='scaleX('+(h>0?scrollY/h:0)+')';t=false})},{passive:true})}
var els=document.querySelectorAll('.reveal');
if(!('IntersectionObserver' in window)){document.documentElement.classList.add('rvfail');return}
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12,rootMargin:'0px 0px -6% 0px'});
els.forEach(function(e){io.observe(e)});
setTimeout(function(){if(!document.querySelector('.reveal.in'))document.documentElement.classList.add('rvfail')},3500);
})();
