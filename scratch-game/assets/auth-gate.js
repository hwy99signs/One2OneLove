(() => {
  let gameSessionId=null;
  window.O2OLAnalytics={
    startGame(){gameSessionId=crypto.randomUUID();return gameSessionId;},
    track(){}, getGameSessionId(){return gameSessionId;}
  };
  function boot(){
    const url=new URL(location.href);
    if(url.searchParams.has('ticket')){url.searchParams.delete('ticket');history.replaceState(null,'',url.pathname+url.search+url.hash);}
    document.getElementById('o2olAccessOverlay')?.remove();
    if(!document.querySelector('.screen.active'))document.getElementById('home')?.classList.add('active');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();