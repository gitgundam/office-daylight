import * as T from 'three'
const vertexShader = 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'

// Screen-space contact occlusion complements the much lower frequency light field.
// Reconstruct view-space geometry from the resolved depth, choosing derivatives
// towards the nearest continuous surface on each axis.
const contact = `
 varying vec2 coord;
 uniform sampler2D zBuffer;
 uniform vec2 size, aperture;
 uniform vec2 range;
 float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 vec3 pos(vec2 st){
   float d=texture2D(zBuffer,st).r;
   float z=range.x/(1.-d*range.y);
   return vec3((2.*st-1.)*aperture,-1.)*z;
 }
 void main(){
   vec2 px=1./size;
   vec2 st=(floor(coord*size)+.5)*px;
   vec3 p=pos(st);
   if(p.z< -18.){gl_FragColor=vec4(1.,18.,0.,1.);return;}
   vec3 l=p-pos(st-vec2(px.x,0.)),r=pos(st+vec2(px.x,0.))-p;
   vec3 b=p-pos(st-vec2(0.,px.y)),t=pos(st+vec2(0.,px.y))-p;
   vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
   float seed=noise(gl_FragCoord.xy);
   float a=6.2831853*seed;
   vec2 dir=vec2(cos(a),sin(a));
   float radius=clamp(.15*size.y/(-2.*p.z*aperture.y),6.,105.);
   float sum=0.;
   for(int i=0;i<18;i++) {
     float f=(float(i)+seed)/18.;
     vec2 delta=round(dir*(1.55+radius*f*f))*px;
     vec3 sampleVec=pos(st+delta)-p;
     float dist2=dot(sampleVec,sampleVec);
     float occ=dot(n,sampleVec)*inversesqrt(dist2+1.e-6);
     sum+=max(occ-.07,0.)*max(1.-dist2*30.,0.);
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   }
   gl_FragColor=vec4(max(.29,1.-sum*.119),-p.z,0.,1.);
 }
`
// Sample the radiance pyramid once per view. Avoid a single bright LED
// or a powered-off display controlling the entire image.
const meter = `
  uniform sampler2D frame;
  uniform vec2 size;
  void main(){
    float scale=log2(max(size.x/14.,size.y/10.));
    float sum=0.,weight=0.;
    for(int i=0;i<14;i++)for(int j=0;j<10;j++){
      vec2 st=(vec2(i,j)+.5)/vec2(14.,10.);
      vec2 r=st-.5;
      float w=1.-1.5*dot(r,r);
      vec3 c=textureLod(frame,st,scale).rgb;
      float lum=dot(c,vec3(.2126,.7152,.0722));
      sum+=w*min(.75,lum);
      weight+=w;
    }
    float key=sum/weight;
    float adapt=clamp(pow(.284/(key+.103),1.51),.63,1.14);
    gl_FragColor=vec4(adapt,key,0,1);
  }
`
const finish = `
 varying vec2 coord;
 uniform sampler2D frame,contactMap,zBuffer,lightMeter;
 uniform vec2 size;
 uniform vec2 range;
 uniform float exposure;
 uniform bool extended,floatBuffer;
 vec3 display(vec3 x){
   x=max(x,vec3(0.));
   float peak=max(max(x.r,x.g),x.b);
   const float start=.54;
   if(peak<start)return x;
   float p=1.-.46*.46/(peak-.08);
   return mix(x*(p/peak),vec3(p),1.-1./(1.+.085*(peak-p)));
 }

 float shadow(vec2 st){
   float z=range.x/(1.-texture2D(zBuffer,st).r*range.y);
   if(z>17.9)return 1.;
   vec2 res=vec2(textureSize(contactMap,0));
   vec2 center=floor(st*res)+.5;
   float occ=.025,w=.025;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec2 p=center+vec2(i,j);
     vec2 data=texture2D(contactMap,p/res).rg;
     vec2 d=p-st*res;
     float weight=exp(-.64*dot(d,d)-abs(data.g-z)*56./max(1.,z));
     w+=weight;occ+=data.r*weight;
   }
   return occ/w;
 }
 void main(){
   vec2 st=coord;
   vec3 rgb=textureLod(frame,st,0.).rgb * exposure * shadow(st)*texture2D(lightMeter,vec2(.5)).r;
   if(extended){
     float top=max(max(rgb.r,rgb.g),rgb.b);
     float head=max(top-.68,0.);
     float peak=min(top,.68)+head/(1.+head/3.32);
     vec3 exposed=clamp(rgb/max(top,.0001),0.,1.)*clamp(peak,0.,4.);
     gl_FragColor=vec4(floatBuffer?exposed:.5*sqrt(exposed),1.);
   }else{
     gl_FragColor=vec4(display(rgb),1.);
     #include <colorspace_fragment>
   }

 }
`
export function cameraPass(camera, size, hdr) {
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const ao = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    format: T.RGFormat,
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter
  })
  const lightMeter = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const aperture = new T.Vector2()
  const uniforms = {
    extended: { value: false },
    floatBuffer: { value: false },
    frame: { value: hdr.texture },
    size: { value: size },
    exposure: { value: 1.39 },
    contactMap: { value: ao.texture },
    lightMeter: { value: lightMeter.texture },
    zBuffer: { value: hdr.depthTexture },
    range: { value: new T.Vector2(camera.near, 1 - camera.near / camera.far) },
    aperture: { value: aperture }
  }
  const passes = [contact, finish, meter].map(
    (fragmentShader) =>
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false
      })
  )
  function draw(renderer) {
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    aperture.set(tan * camera.aspect, tan)
    ao.setSize(Math.ceil(size.x * 0.66), Math.ceil(size.y * 0.66))
    quad.material = passes[2]
    renderer.setRenderTarget(lightMeter)
    renderer.render(quad, ortho)
    quad.material = passes[0]
    renderer.setRenderTarget(ao)
    renderer.render(quad, ortho)
    quad.material = passes[1]
    renderer.setRenderTarget(null)
    renderer.render(quad, ortho)
  }
  return { draw, uniforms, lightMeter }
}
