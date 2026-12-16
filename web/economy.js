/* RiftMester Studio — pure functions. No client access, no shop actions. */
(function(root){
  "use strict";
  function quote(db, goal, inventory, gold) {
    const target = db[goal];
    if (!target || !Number.isFinite(gold) || gold < 0) return null;
    const bag = inventory.map(String);
    // Resolve the most valuable matching composites first. A slot may be spent only once.
    function resolve(id, path) {
      id = String(id);
      const item = db[id];
      if (!item || path.includes(id) || path.length > 10 || !Number.isFinite(item.gold) || item.gold<0)
        throw Error("Invalid recipe");
      const at = bag.indexOf(id);
      if (at !== -1) {
        bag.splice(at,1);
        return {id,done:true,credit:item.gold,parts:[]};
      }
      const parts = (item.from||[]).map(child=>resolve(child,path.concat(id)));
      const credit = parts.reduce((sum,c)=>sum+c.credit,0);
      if(credit>item.gold) throw Error("Inconsistent recipe");
      return {id,done:false,credit,parts};
    }
    try {
      const tree = resolve(goal,[]);
      const due = target.gold-tree.credit;
      return {...tree,due,missing:Math.max(0,due-Math.floor(gold)),
        percent:due?Math.min(100,Math.floor(gold)*100/due):100,remaining:bag};
    } catch {return null;}
  }
  function time(sec){
    const t=Math.max(0,Math.floor(sec));
    return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
  }
  function sample(s,now=Date.now()/1000){
    if (!s?.connected || !s.live || !s.inGame || !Number.isFinite(s.studioSample) ||
        now-s.studioSample>9 || now-s.studioSample< -3 || !Number.isFinite(s.gameTime) ||
        !Number.isFinite(s.studioGold) || s.studioGold<0 || !Array.isArray(s.studioSlots)) return null;
    const slots=Array(6).fill(null),counts=Array(6).fill(0);
    for(const i of s.studioSlots){
      if(!Number.isInteger(i.slot) || i.slot<0 || !/^\d+$/.test(i.id))return null;
      if(i.slot>=6)continue;
      if(slots[i.slot]!==null)return null;
      slots[i.slot]=String(i.id);
      counts[i.slot]=Math.min(99,Math.max(1,parseInt(i.count,10)||1));
    }
    return {gold:Math.floor(s.studioGold),slots,counts,sec:s.gameTime,key:String(s.championKey||""),
      sr:s.studioMap===11 && s.studioMode==="CLASSIC"};
  }
  const api={quote,time,sample};
  if(typeof module!=="undefined" && module.exports)module.exports=api;
  else root.RiftEconomy=api;
})(globalThis);
