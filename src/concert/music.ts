// Eight bars of original 120 BPM synth pop, scheduled on the audio clock.
export function soundtrack(elapsed:number) {
  const ac=new AudioContext();
  const visibility=()=>{if(document.hidden) void ac.suspend();else void ac.resume();};
  document.addEventListener('visibilitychange',visibility);
  const master=ac.createGain();
  master.gain.value=.23;
  master.connect(ac.destination);
  const start=ac.currentTime-elapsed;
  let next=Math.ceil((elapsed+.04)*8);
  function note(at:number,freq:number,duration:number,volume:number,type:OscillatorType,kick=false) {
    const osc=ac.createOscillator(), env=ac.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(freq,at);
    if(kick) osc.frequency.exponentialRampToValueAtTime(43,at+.109);
    env.gain.setValueAtTime(.0001,at);
    env.gain.linearRampToValueAtTime(volume,at+.009);
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);
    osc.connect(env).connect(master);
    osc.start(at);osc.stop(at+duration);
  }
  const notes=[0,7,12,14,16,12,7,12,0,7,12,19,16,14,12,7];
  return {
    update(){
      const t=ac.currentTime-start;
      next=Math.max(next,Math.ceil(t*8));
      while(next/8<t+.18) {
        const at=start+next/8;
        const base=[174.61,196,164.81,220][Math.floor(next/16)%4];
        if(next%4===0) note(at,152,.36,.84,'sine',true);
        if(next%4===2) {
          note(at,base/2,.36,.55,'triangle');
          note(at,8700,.052,.066,'triangle');
        }
        if(next%8===0) for(const n of [0,7,12]) note(at,base*2**(n/12),1.28,.127,'triangle');
        if(next%2===0 || next%16===15)
          note(at,base*2*2**(notes[Math.floor(next/2)%16]/12),.326,.177,'sine');
        next++;
      }
      return Math.max(0,t);
    },
    dispose(){
      document.removeEventListener('visibilitychange',visibility);
      master.disconnect();
      void ac.close();
    }
  };
}
