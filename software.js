/* Orthographic software renderer for computers with GPU acceleration disabled.
   Build a 3D relief once per resize, cache its normals and relight it on demand.
   Projection of each fabric row follows the same curved opening as the GLSL. */
async function softwareJacket(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return null;
  const asset=await inflateLettering();
  const map=Float32Array.from(asset.image.data,THREE.DataUtils.fromHalfFloat);
  asset.dispose();
  const off=document.createElement('canvas'),oc=off.getContext('2d');
  let w,h,W,H,S,s,d,field,reflections,amount,pixels,bitmap,lightX,lightY;
  const colors=new Uint32Array(2*65536),studio=new Uint8Array(65536);
  const table=new Float32Array(256*256);
  let seed=24;
  for(let i=0;i<table.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    table[i]=seed/4294967296;
  }
  function smooth(v){
    return v<0?0:v>1?1:v*v*(3-2*v);
  }
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y);
    const a=smooth(x-i),b=smooth(y-j);
    const v=i&255,t=(i+1)&255,r=(j&255)*256,k=((j+1)&255)*256;
    return (table[r+v]*(1-a)+table[r+t]*a)*(1-b)+(table[k+v]*(1-a)+table[k+t]*a)*b;
  }
  function fbm(x,y){return noise(x,y)*.72+noise(2.07*x+7.3,2.07*y+7.3)*.28}
  const gamma=v=>Math.round(255*Math.pow(clamp(v),1/2.2));
  function palette(){
    for(let i=0;i<256;i++){
      const q=i/255;
      const c=smooth((q+.02)/.62),warm=smooth((q-.63)*2.7)*.42;
      const white=smooth((q-.55)*2.7)*.67;
      const red=.25+.75*c,green=.014+.065*c+.135*warm,blue=.001+.003*c+.028*warm;
      for(let j=0;j<256;j++){
        const light=.82*j/255;
        colors[i*256+j]=0xff000000|gamma(red+light)|(gamma(green+light*.985)<<8)|(gamma(blue+light*.96)<<16);
        colors[65536+i*256+j]=0xff000000|gamma(.05+.45*c+.32*white+light)|
          (gamma(.19+.55*c+.19*white+light)<<8)|(gamma(.52+.48*c+light)<<16);
      }
    }
  }
  palette();
  function sample(x,y,channel){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=(960*j+i)*4+channel;
    return (1-v)*((1-u)*map[a]+u*map[a+4])+v*((1-u)*map[a+3840]+u*map[a+3844]);
  }
  function geometry(){
    const K=Math.min(.965*w/960,.74*h/470),stretch=clamp(.9*h/w,1,1.27);
    const B=Math.min(h/6.4,150*S),unit=B*.36;
    const gapExtra=Math.max(0,23*s/K-20);
    const size=W*H,heights=new Float32Array(size);
    field=new Uint32Array(size);
    amount=new Uint8Array(size);reflections=new Uint16Array(size);
    const bend=new Float32Array(W),edge=new Float32Array(W);
    for(let col=0;col<W;col++){
      const u=Math.abs(col+.5-W*.5)/d;
      bend[col]=13*Math.sin(u/s*.0046+.7)*s-u*.05;
      const er=clamp((u-25*s)/(52*s));
      edge[col]=Math.sqrt(er*(2-er));
    }
    for(let row=0;row<H;row++){
      const y=(row+.5)/d,my=(y-h*.55)/K/stretch+234.5;
      for(let col=0;col<W;col++){
        const index=row*W+col,x=(col+.5-W*.5)/d,side=x<0?-1:1,u=Math.abs(x)/s;
        const v=(y+bend[col])/B,id=Math.floor(v),q=v-id;
        const big=fbm(u*.0095+id*3.7+side*9,q*1.1);
        const wrinkle=noise(u*.075+side*12+id*4.9+q*.9,id*1.4+q*3);
        const puck=fbm(u*.03+side*5,id*5.3+q*.9);
        const seam=(2*q-1)**4;
        const base=Math.sqrt(4*q*(1-q))*(.89+.18*big)*(1+((puck-.5)*.67+(wrinkle-.5)*.195)*seam);
        const mx=x/K-side*gapExtra+479.5;
        let letter=0,flat=0;
        if(mx>=0&&mx<959&&my>=0&&my<469){
          letter=sample(mx,my,0);
          flat=smooth(sample(mx,my,1)/.39);
          if(sample(mx,my,2)>.49) field[index]=65536;
        }
        heights[index]=(base*unit*(1-flat)+letter*K*1.08)*edge[col];
      }
    }
    // Shading coordinates for each 3D surface point, with a thin ripstop grid.
    const screen=Math.max(1,Math.round(d));
    for(let row=0;row<H;row++){
      const a=Math.max(0,row-screen)*W,b=Math.min(H-1,row+screen)*W;
      for(let col=0;col<W;col++){
        const i=row*W+col;
        const dx=(heights[i-screen] - heights[i+screen])*d/(screen*2)||0;
        const dy=(heights[b+col]-heights[a+col])*d/(screen*2);
        const z=1/Math.sqrt(dx*dx+dy*dy+1);
        const key=clamp((-.42*dx+.62*dy+.66)*z);
        const low=clamp(heights[i]/unit);
        const weave=Math.min(col%(5*d*s),row%(5*d*s))<.6*d*s?.975:1;
        const word=field[i]!==0;
        const q=(word?(.09+key*(.44+.48*low)):(key*(.42+.58*low)))*weave;
        amount[i]=Math.round((.14+.86*smooth((low-.05)/.73))*(word?255:173));
        field[i]+=Math.round(clamp(q)*255)*256;
        reflections[i]=Math.round(127+254*z*z*dx)+Math.round(127+254*z*z*dy)*256;
      }
    }
  }
  function illuminate(lx,ly){
    if(lx===lightX&&ly===lightY) return;
    lightX=lx;lightY=ly;
    for(let i=0;i<65536;i++){
      const x=((i&255)-127)/127-.16*lx,y=((i>>8)-127)/127-.16*ly;
      const soft=(cx,cy,dx,dy,b)=>(1-smooth((Math.abs(x-cx)-dx)/b))*(1-smooth((Math.abs(y-cy)-dy)/b));
      studio[i]=Math.round(255*(soft(-.1,.7,.5,.024,.24)*.38+soft(-.1,.42,.7,.1,.34)*.044+
        soft(-.78,.1,.03,.3,.16)*.3+soft(.3,-.72,.5,.02,.20)*.074)*1.8);
    }
    for(let i=0;i<pixels.length;i++){
      pixels[i]=colors[field[i]+((studio[reflections[i]]*amount[i])>>8)];
    }
    oc.putImageData(bitmap,0,0);
  }
  function resize(width,height){
    if(w===width&&h===height)return S;
    w=width;h=height;
    S=clamp(Math.sqrt(w*h)/1140,.6,1.5);
    s=Math.min(S,w*.00135);
    // Keep memory bounded when software rendering on a high-density display.
    d=Math.min(w<=600?1.75:2,Math.max(devicePixelRatio||1,1),Math.sqrt(2300000/(w*h)));
    W=2*Math.round(w*d/2);H=Math.round(h*d);
    canvas.width=off.width=W;canvas.height=off.height=H;
    bitmap=oc.createImageData(W,H);
    pixels=new Uint32Array(bitmap.data.buffer);
    lightX=lightY=null;
    geometry();return Math.min(S,Math.max(.58,h*.00132));
  }
  function draw(zip,out,angle,lx,ly){
    illuminate(Math.round(lx*18)/18,Math.round(ly*18)/18);
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
    const cx=W*.5,mid=w*.5;
    const gap=y=>w*.45*(1-Math.exp(-((Math.max(0,zip-y)/h*1.5)**1.55)))+out;
    const closed=Math.min(H,Math.ceil(zip*d));
    if(!out&&closed<H) ctx.drawImage(off,0,closed,W,H-closed,0,closed,W,H-closed);
    const rows=out?H:closed;
    for(let j=0;j<rows;j++){
      const g=gap(j/d)*d;
      if(g>=cx)continue;
      const k=1-g/cx;
      const r=(k+.52+Math.sqrt((k-.52)**2+.02))*.4951;
      const l=Math.round(cx*r);
      ctx.drawImage(off,0,j,cx,1,Math.round(cx-g)-l,j,l,1);
      ctx.drawImage(off,cx,j,cx,1,Math.round(cx+g),j,l,1);
    }
    ctx.setTransform(W/w,0,0,H/h,0,0);
    for(const side of [-1,1]){
      const edge=new Path2D();
      const point=(y,width)=>mid+side*(gap(y)+width);
      edge.moveTo(point(-10,0),-10);
      for(let y=-8;y<h+12;y+=2)edge.lineTo(point(y,0),y);
      ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
      ctx.shadowColor='rgba(6,16,59,.66)';ctx.shadowBlur=25*d*s;ctx.shadowOffsetX=-side*10*d*s;
      ctx.strokeStyle='#151e48';ctx.lineWidth=3*s;ctx.stroke(edge);
      ctx.restore();
      const tape=new Path2D(),stitch=new Path2D();
      for(let y=-10;y<=h+12;y+=2){
        const slope=(gap(y+1)-gap(y-1))*.5,n=Math.sqrt(1+slope*slope)*s;
        const edgeX=point(y,12*n),stitchX=point(y,33*n);
        if(y===-10){tape.moveTo(edgeX,y);stitch.moveTo(stitchX,y)}
        else{tape.lineTo(edgeX,y);stitch.lineTo(stitchX,y)}
      }
      ctx.strokeStyle='#1d275a';ctx.lineWidth=24.5*s;ctx.stroke(tape);
      ctx.strokeStyle='#111638';ctx.lineWidth=19*s;ctx.stroke(tape);
      ctx.save();ctx.strokeStyle='#ffc08c';ctx.lineWidth=2.7*s;ctx.lineCap='round';
      ctx.setLineDash([7.5*s,7.5*s]);ctx.stroke(stitch);ctx.restore();
    }
    for(const side of [-1,1]){
      for(let y=(side<0?-7.5:0)*s;y<h+12;y+=15*s){
        const slope=(gap(y+1)-gap(y-1))*.5;
        ctx.save();ctx.translate(pointX(side,y),y);ctx.rotate(-Math.atan(slope*side));ctx.scale(side*s,s);
        ctx.fillStyle='#080e2c';ctx.beginPath();ctx.roundRect(-6,-1.5,18,10,2.8);ctx.fill();
        ctx.fillStyle=gradient(0,-4.5,0,4.5,['#c0c4ca','#ffffff','#f1f6ff','#acb8cc','#697689']);
        ctx.beginPath();ctx.roundRect(-6.4,-4.5,17.3,9,2.45);ctx.fill();
        ctx.restore();
      }
    }
    function pointX(side,y){return mid+side*gap(y)}
    if(zip<h+45*S) drawHardware(mid,zip,Math.min(S,Math.max(.58,h*.00132)),angle);
  }
  function gradient(x,y,X,Y,colors){
    const g=ctx.createLinearGradient(x,y,X,Y);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function drawHardware(x,y,scale,angle){
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    function round(x,y,w,h,r){
      const path=new Path2D();path.roundRect(x,y,w,h,r);return path;
    }
    function chrome(path,from,to,shadow=3){
      ctx.save();
      ctx.shadowColor='#0b113ba6';ctx.shadowBlur=shadow*scale*d;
      ctx.shadowOffsetY=shadow*.72*scale*d;ctx.shadowOffsetX=shadow*.28*scale*d;
      ctx.fillStyle=gradient(from,-5,to,3,['#4f596c','#f6fcff','#a5aebc','#656f89','#e0ecf9','#fff','#707989','#e7f4ff','#8b96ab','#3c4155']);
      ctx.fill(path);ctx.restore();
      ctx.lineWidth=2;ctx.strokeStyle=gradient(0,-30,10,35,['#fff','#858898','#34394d','#c6ccda']);ctx.stroke(path);
    }
    const slider=new Path2D('M-17 35 Q-24 34 -25 24 C-25 4 -36 -7 -36 -22 C-36 -42 -13 -43 -7 -33 Q0 -22 7 -33 C13 -43 36 -42 36 -22 C36 -7 25 4 25 24 Q24 34 17 35Z');
    chrome(slider,-36,36,10);
    ctx.fillStyle=gradient(-2,-32,1,31,['#f9ffff99','#cdd0d8bb','#141e354d','#151d3094']);
    ctx.fill(slider);
    ctx.fillStyle='#202637';ctx.fill(round(-14,-26,28,51,11));
    chrome(round(-11,-27,22,34,9),-12,12);
    chrome(round(-19,-10,38,57,12),-19,19);
    ctx.fillStyle='#1a2033';ctx.fill(round(-11,-3,22,42,7));
    chrome(round(-9,-24,18,32,8),-10,10);
    ctx.translate(0,29);ctx.rotate(-angle);
    const tag=round(-29,10,58,190,16);
    tag.addPath(round(-10,26,20,10,5));
    ctx.save();ctx.shadowColor='#190a24a8';ctx.shadowBlur=13*d*scale;
    ctx.shadowOffsetX=7*d*scale;ctx.shadowOffsetY=11*d*scale;
    ctx.fillStyle='#7295c2';ctx.translate(0,3);ctx.fill(tag,'evenodd');ctx.restore();
    ctx.fillStyle=gradient(-29,0,29,0,['#a3c0e1','#e8f6ff','#d4eaff','#c6e3ff','#c3e0fd','#b8d9fd','#86a9d4']);
    ctx.fill(tag,'evenodd');ctx.strokeStyle='#e5f7ff';ctx.lineWidth=1.4;ctx.stroke(tag);
    ctx.strokeStyle='#91b2da';ctx.lineWidth=1.2;ctx.stroke(round(-24.6,14.5,49.2,181,12));
    ctx.beginPath();ctx.moveTo(-11,-4);ctx.bezierCurveTo(-11,8,-16,33,0,33);ctx.bezierCurveTo(16,33,11,8,11,-4);
    ctx.strokeStyle='#30394d';ctx.lineWidth=9;ctx.stroke();
    ctx.strokeStyle=gradient(-15,6,15,4,['#696f83','#f9ffff','#818c9c','#f6fdff','#5c6577','#f7feff','#566379']);ctx.lineWidth=7.4;ctx.stroke();
    ctx.save();ctx.translate(0,105);ctx.rotate(Math.PI/2);
    ctx.font='900 24px Archivo, Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#0b1546';ctx.fillText('PULL ME',0,1,115);ctx.restore();
    for(let i=0;i<3;i++){
      ctx.fillStyle='#ecfbff';ctx.fill(round(-14,171+i*6,28,3,1.5));
      ctx.fillStyle='#82a6d2';ctx.fill(round(-14,170+i*6,28,2.5,1.25));
    }
    ctx.restore();
  }
  return {draw,resize};
}
