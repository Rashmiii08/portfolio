/* The jacket and its hardware are one live Three.js scene.
   All distance measurements are in unscaled CSS pixels. */
'use strict';
async function inflateLettering() {
  const w=960,h=470,n=w*h;
  const img=new Image();
  img.src=LETTER_ART;
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0);
  const px=ctx.getImageData(0,0,w,h).data;
  let field=new Float32Array(n),temp=new Float32Array(n);
  for(let j=0;j<n;j++) field[j]=px[4*j]/255;
  // Separable diffusion rounds the outlines. The wider pass pulls the stitching flat.
  function soften(iterations){
    for(let k=0;k<iterations;k++){
      for(let i=1;i<n-1;i++) temp[i]=(field[i-1]+field[i]+field[i+1])/3;
      for(let i=w;i<n-w;i++) field[i]=(temp[i-w]+temp[i]+temp[i+w])/3;
    }
  }
  soften(12);
  const shapes=field.slice(),indices=new Uint32Array(n),u=new Float32Array(n);
  let count=0;
  for(let i=w;i<n-w;i++) if(shapes[i]>.47) indices[count++]=i;
  // Solve -Laplacian(u) = 1 with the edge of each glyph pinned to zero.
  for(let t=0;t<130;t++){
    for(let j=0;j<count;j++){
      const i=indices[j];
      u[i]+=1.86*((u[i-1]+u[i+1]+u[i-w]+u[i+w]+1)*.25-u[i]);
    }
  }
  soften(138);
  const texels=new Uint16Array(n*4),half=THREE.DataUtils.toHalfFloat;
  for(let i=0;i<n;i++){
    if(field[i]<.00001 && !u[i]) continue;
    texels[4*i]=half(Math.sqrt(2.6*Math.max(0,u[i])));
    texels[4*i+1]=half(field[i]);
    texels[4*i+2]=half(shapes[i]);
    texels[4*i+3]=half(1);
  }
  const tex=new THREE.DataTexture(texels,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

function makeSlider(light) {
  const slider=new THREE.Group(),tab=new THREE.Group();
  const metal=new THREE.ShaderMaterial({
    uniforms:{uL:light},
    vertexShader:`varying vec3 N; varying vec2 XY;
      void main(){N=normalMatrix*normal;XY=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 N; varying vec2 XY;uniform vec2 uL;
    void main(){
      vec3 n=normalize(N);
      vec3 r=reflect(vec3(0.,0.,-1.),n);
      vec2 p=r.xy+XY*.021-uL*.09;
      float q=p.y-.32*p.x+.065*sin(p.x*9.);
      float v=.58+.21*sin(q*9.)+.09*cos(p.x*8.);
      v+=.24*smoothstep(.26,.32,q)-.48*smoothstep(.45,.48,q);
      v+=.42*(1.-smoothstep(.08,.23,abs(q+.24)));
      v-=.36*(1.-smoothstep(.0,.19,abs(p.x-.24)));
      v+=.45*(1.-smoothstep(.0,.07,abs(p.x+.43)));
      v*=.85+.15*n.z+.16*n.y;
      vec3 steel=mix(vec3(.07,.10,.18),vec3(.97,1.,1.04),clamp(v,0.,1.));
      steel+=max(0.,v-.92);
      gl_FragColor=vec4(steel,1.);
    }`
  });
  function rounded(x,y,w,h,r,path=new THREE.Shape()){
    const x1=x-w/2,x2=x+w/2,y1=y-h/2,y2=y+h/2;
    path.moveTo(x1+r,y1);
    path.lineTo(x2-r,y1);path.quadraticCurveTo(x2,y1,x2,y1+r);
    path.lineTo(x2,y2-r);path.quadraticCurveTo(x2,y2,x2-r,y2);
    path.lineTo(x1+r,y2);path.quadraticCurveTo(x1,y2,x1,y2-r);
    path.lineTo(x1,y1+r);path.quadraticCurveTo(x1,y1,x1+r,y1);
    return path;
  }
  function extrude(group,shape,z,depth,bevel,material=metal){
    const geo=new THREE.ExtrudeGeometry(shape,{depth,curveSegments:12,bevelEnabled:true,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:6});
    const mesh=new THREE.Mesh(geo,material);
    mesh.position.z=z;group.add(mesh);return mesh;
  }
  function paintedPlane(group,w,h,x,y,z,paint,order){
    const canvas=document.createElement('canvas');
    canvas.width=w*3;canvas.height=h*3;
    const ctx=canvas.getContext('2d');
    ctx.scale(3,3);paint(ctx);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    group.add(mesh);mesh.position.set(x,y,z);mesh.renderOrder=order;return mesh;
  }
  function shadow(group,w,h,r,x,y,z) {
    paintedPlane(group,w+68,h+68,x,y,z,c=>{
      c.fillStyle='#080d2b';c.shadowColor='#130923aa';c.shadowBlur=36;
      c.shadowOffsetY=23;c.shadowOffsetX=15;
      c.beginPath();c.roundRect(34,34,w,h,r);c.fill();
    },1);
  }
  shadow(slider,58,72,18,1,-4,1);
  const body=new THREE.Shape();
  body.moveTo(-16,-32);body.quadraticCurveTo(-22,-31,-22,-22);
  body.bezierCurveTo(-22,-4,-33,7,-33,22);
  body.bezierCurveTo(-33,40,-13,39,-7,30);
  body.quadraticCurveTo(0,21,7,30);
  body.bezierCurveTo(13,39,33,40,33,22);
  body.bezierCurveTo(33,7,22,-4,22,-22);
  body.quadraticCurveTo(22,-31,16,-32);body.closePath();
  extrude(slider,body,5,4,3.7);
  const recess=new THREE.MeshBasicMaterial({color:0x414d62});
  extrude(slider,rounded(0,0,27,48,10),13,1,1.5,recess);
  extrude(slider,rounded(0,9,17,31,8),15,5,3.1);
  extrude(slider,rounded(0,-14,19,10,4),15,3,1.7);
  const link=rounded(0,-16,29,47,10);
  link.holes.push(rounded(0,-16,21,38,8,new THREE.Path()));
  extrude(slider,link,24,3,1.8);
  extrude(slider,rounded(0,11,14,25,6),27,3,2.6);
  slider.add(tab);
  tab.position.set(0,-29,0);
  shadow(tab,55,180,14,2,-111,3);
  const rubber=new THREE.MeshStandardMaterial({color:0xc3e0ff,roughness:.48,metalness:.07});
  const pull=rounded(0,-105,52,184,13);
  pull.holes.push(rounded(0,-32,25,15,6,new THREE.Path()));
  extrude(tab,pull,30,3,3,rubber);
  // A steel D-link passes through the rubber eyelet and around the bridge.
  const curve=new THREE.CatmullRomCurve3([
    [-9,1,25],[-10,-7,33],[-9,-21,40],[-7,-29,40],[0,-32,36],[7,-29,40],[9,-21,40],[10,-7,33],[9,1,25]
  ].map(v=>new THREE.Vector3(...v)));
  tab.add(new THREE.Mesh(new THREE.TubeGeometry(curve,60,3.85,16,false),metal));
  paintedPlane(tab,54,187,0,-105,36.15,c=>{
    c.strokeStyle='#577ca888';c.lineWidth=.86;
    c.beginPath();c.roundRect(3,3,48,181,11);c.stroke();
    c.strokeStyle='#ffffffaa';c.beginPath();c.roundRect(4,4,46,179,10);c.stroke();
    c.save();c.translate(27,95);c.rotate(Math.PI/2);
    c.font='900 24px Archivo, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#0b1546';c.fillText('PULL ME',0,1,116);c.restore();
    for(let j=0;j<3;j++){
      c.fillStyle='#779cce';c.beginPath();c.roundRect(13,159+j*6,28,2.5,1.25);c.fill();
      c.fillStyle='#f5fbff';c.fillRect(14,161.4+j*6,26,1);
    }
  },3);
  return {slider,tab};
}

async function createJacket(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false})
      ||canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  if(!gl) return softwareJacket(canvas);
  if((!gl.texStorage2D&&!gl.getExtension('OES_texture_half_float_linear'))) return null;
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,premultipliedAlpha:false});
  renderer.setClearColor(0,0);
  let failed=false;
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{
    failed=true;
    console.error('Unable to render fabric',gl.getShaderInfoLog(fs),gl.getProgramInfoLog(program));
  };
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,1,1,0,.1,900);
  camera.position.z=600;
  const u={uTex:{value:await inflateLettering()},uL:{value:new THREE.Vector2()},uR:{value:new THREE.Vector2()}};
  for(const name of ['uZip','uOut','uK','uMid','uS','uB','uStretch']) u[name]={value:0};
  const fabric=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,depthTest:true,
    vertexShader:`varying vec2 vP; uniform vec2 uR;
      void main(){vP=vec2(uv.x,1.-uv.y)*uR;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:FABRIC
  }));
  fabric.renderOrder=-1;
  scene.add(fabric);
  const {slider,tab}=makeSlider(u.uL);
  const key=new THREE.DirectionalLight(0xfffaff,2.2);key.position.set(-4,7,9);
  scene.add(slider,key,new THREE.HemisphereLight(0xffffff,0x93b3ff,1.75));
  let W,H,S;
  function resize(w,h){
    W=w;H=h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,w<=600?1.75:2));
    renderer.setSize(w,h,false);
    camera.right=w;camera.top=h;camera.updateProjectionMatrix();
    fabric.position.set(w/2,h/2,0);fabric.scale.set(w,h,1);
    const s=Math.max(.6,Math.min(1.5,Math.sqrt(w*h)/1140));
    S=Math.max(.58,Math.min(s, .00132*h));
    slider.scale.setScalar(S);
    u.uR.value.set(w,h);
    u.uS.value=Math.min(s,w*.00135);
    u.uB.value=Math.min(h/6.4,150*s);
    u.uK.value=Math.min(.965*w/960,.74*h/470);
    u.uStretch.value=Math.min(1.27,Math.max(1,h/w*.9));
    u.uMid.value=.55*h;
    return S;
  }
  function draw(zip,out,angle,lx,ly){
    u.uL.value.set(lx,ly);
    u.uZip.value=zip;u.uOut.value=out;
    slider.position.set(.5*W,H-zip,0);
    slider.visible=zip<H+50*S;
    tab.rotation.z=angle;
    renderer.render(scene,camera);
    if(failed) throw new Error("Incompatible WebGL driver.");
  }
  return {resize,draw};
}

