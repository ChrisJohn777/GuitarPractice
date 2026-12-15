class ListenInput extends AudioWorkletProcessor {
 constructor(){super();this.a=new Float32Array(1024);this.b=null;this.i=0}
 process(inputs){
  const [left,right]=inputs[0]||[]
  if(!left)return true
  if(right&&!this.b)this.b=new Float32Array(1024)
  for(let j=0;j<left.length;j++){
   if(!this.i)this.at=currentTime+j/sampleRate
   if(right)this.b[this.i]=right[j]
   this.a[this.i++]=left[j]
   if(this.i===this.a.length){
    this.port.postMessage({at:this.at,a:this.a,b:this.b},this.b?[this.a.buffer,this.b.buffer]:[this.a.buffer])
    this.a=new Float32Array(1024);this.b=right?new Float32Array(1024):null;this.i=0
   }
  }
  return true
 }
}
registerProcessor('listen-input',ListenInput)
