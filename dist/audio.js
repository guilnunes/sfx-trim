'use strict';
// Store boundaries as frame indices. The end frame is exclusive.
function demoSound() {
  const sr=48000, n=sr*3, channels=[];
  for(let ch=0;ch<2;ch++){
    const data=new Float32Array(n);
    let seed=414+ch;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/2147483648-1;
    for(const [start,pitch,amp] of [[.01,.49,.15],[.43,1,1],[1.16,1.22,.77],[1.81,.72,.91]]){
      let phase=0,grain=0;
      for(let i=Math.round(sr*start);i<n;i++){
        const t=i/sr-start;
        const f=pitch*(95+980*Math.exp(-11*t)+45*Math.sin(t*18))*(1+ch*.003);
        phase+=2*Math.PI*f/sr;
        grain=.66*grain+.34*rand();
        const tone=Math.sin(phase+1.7*Math.sin(phase*1.51))+.32*Math.sin(2.04*phase);
        const env=Math.min(1,t*540)*Math.exp(-5.6*t)*(.84+.12*Math.sin(78*t)+.12*Math.cos(t*49));
        data[i]+=amp*env*(tone*.53+grain*.88);
      }
    }
    for(let i=0;i<n;i++) {
      if(i>=sr*.19)data[i]+=.23*data[i-Math.round(sr*.19)];
      if(i>=sr*.35)data[i]+=.11*data[i-Math.round(sr*.35)];
      data[i]=Math.tanh(data[i]*1.35);
    }
    channels.push(data);
  }
  return {sr,channels,n,name:'Laser Burst.wav',demo:true};
}
async function loadSound(file){
  const bytes=await file.arrayBuffer(), dv=new DataView(bytes);
  let sr=48000;
  // Match the source WAV sample rate, independent of output device.
  if(bytes.byteLength>=44 && dv.getUint32(0)===0x52494646 && dv.getUint32(8)===0x57415645){
    for(let i=12;i+16<=bytes.byteLength;){
      if(dv.getUint32(i)===0x666d7420){sr=dv.getUint32(i+12,true);break}
      const size=dv.getUint32(i+4,true);
      i+=8+size+(size%2);
    }
  }
  if(sr<8000||sr>96000)sr=48000;
  const decoder=new OfflineAudioContext(1,1,sr);
  const buf=await decoder.decodeAudioData(bytes);
  if(!buf.length)throw Error('No audio');
  if(buf.numberOfChannels>2)throw Error('channels');
  return {sr:buf.sampleRate,n:buf.length,channels:Array.from({length:buf.numberOfChannels},(_,i)=>buf.getChannelData(i)), name:file.name};
}
function cut(sound,edit){
  const length=edit.b-edit.a;
  const frames=ms=>Math.min(length,Math.round(ms*sound.sr/1000));
  const fi=frames(edit.fadeIn), fo=frames(edit.fadeOut);
  return sound.channels.map(track=>{
    const out=track.slice(edit.a,edit.b);
    for(let i=0;i<fi;i++)out[i]*=i/Math.max(1,fi-1);
    for(let i=0;i<fo;i++)out[length-i-1]*=i/Math.max(1,fo-1);
    return out;
  });
}
function wav(channels,sr){
  const count=channels.length, frames=channels[0].length, size=frames*count*2;
  const bytes=new ArrayBuffer(44+size), v=new DataView(bytes);
  function str(p,s){for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))}
  const u16=(p,n)=>v.setUint16(p,n,true), u32=(p,n)=>v.setUint32(p,n,true);
  str(0,'RIFF');u32(4,36+size);str(8,'WAVEfmt ');u32(16,16);u16(20,1);
  u16(22,count);u32(24,sr);u32(28,sr*count*2);u16(32,count*2);u16(34,16);
  str(36,'data');u32(40,size);
  let p=44;
  for(let i=0;i<frames;i++)for(const channel of channels){
    const x=Math.max(-1,Math.min(1,channel[i]));
    v.setInt16(p,Math.max(-32768,Math.min(32767,Math.round(x*32768))),true);
    p+=2;
  }
  return bytes;
}
