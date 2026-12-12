import * as T from 'three'
import { textures } from './materials.js'

// The porcelain glaze is almost flat. Only the edges bend the reflected
// window appreciably. Stone veining is mostly below that glaze.
export function porcelain() {
  const mat = new T.MeshStandardMaterial({ color: 0xbebcba, roughness: 0.22 })
  mat.userData.floor = true
  return mat
}

export function stoneShader(s) {
  s.uniforms.stoneMap = { value: textures.stone }
  s.vertexShader =
    'varying vec2 tilePoint;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntilePoint=position.xz;')
  s.fragmentShader =
    `
    varying vec2 tilePoint;
    uniform sampler2D stoneMap;
    vec3 tileId(vec2 p) {
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.xxy+v.yzz)*v.zyx);
    }
  ` +
    s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
    // Rectified 800 by 1600 mm tiles, independently cut from the same slab.
    const vec2 pitch=vec2(.8,1.6);
    vec2 xy=tilePoint+vec2(.22,.36);
    vec2 t=floor(xy/pitch);
    vec3 variation=tileId(t);
    vec2 local=xy-(t+.5)*pitch;
    vec2 boundary=.5*pitch-abs(local);
    vec2 fw=clamp(fwidth(xy),vec2(.0001),vec2(.12));
    vec2 lines=1.-smoothstep(vec2(.0001),fw*.81+.001,boundary);
    lines*=min(vec2(1.),vec2(.00132)/fw);
    float joint=max(lines.x,lines.y);
    vec2 flip=sign(variation.xy-.5);
    vec2 tc=.5+local*flip/2.42+(variation.yz-.5)*vec2(.61,.3);
    vec2 du=dFdx(xy)*flip/2.42,dv=dFdy(xy)*flip/2.42;
    vec3 mineral=textureGrad(stoneMap,tc,du,dv).rgb;
    vec3 base=mineral/vec3(.49,.47,.464);
    float m=dot(base,vec3(.25,.6,.15));
    vec3 second=textureGrad(stoneMap,tc.yx*1.72+.35,du.yx*1.72,dv.yx*1.72).rgb;
    float tint=dot(second,vec3(.6,.9,.6));
    diffuseColor.rgb*=clamp(.19*base+.81+.84*(m-1.)+.32*(tint-1.)+.052*(variation.x-.5),.62,1.38);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.143,.138,.135),joint*.86);
    vec2 bevel=(1.-smoothstep(vec2(.0003),vec2(.0025)+fw*.6,boundary))*sign(local)*min(vec2(1.),vec2(.0016)/fw);
    vec2 waviness=.00037*sin(xy*14.+variation.xy*6.)+.00016*cos(xy*49.+tint)+.00029*(variation.yz-.5);
    vec2 polishSlope=waviness+bevel*.037;
    float polishBlur=clamp((m-1.)*.6+(tint-1.)*.75+.41*variation.y,-.17,.71);
  `
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    normal=normalize(mat3(viewMatrix)*vec3(polishSlope.x,1.,polishSlope.y));
    roughnessFactor=.15+polishBlur*.04+joint*.38;
  `
      )
}
