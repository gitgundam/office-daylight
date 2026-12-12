import * as T from 'three'

// Source bitmaps also travel inside the single-file build. Separate the
// swatches before mip generation so different materials never bleed together.
export const textures = {}
export async function loadSurfaces() {
  const loader = new T.TextureLoader()
  const urls = window.officeMaps ?? {}
  await Promise.all(
    ['city', 'surfaces', 'stone'].map(async (name) => {
      let t = await loader.loadAsync(urls[name] ?? import.meta.env.BASE_URL + 'maps/' + name + '.png')
      if (name === 'surfaces') {
        const names = ['shade', 'nylon', 'plastic', 'laminate']
        for (let [i, key] of names.entries()) {
          let c = document.createElement('canvas')
          const w = Math.floor(t.image.width * 0.5) - 12
          c.width = c.height = w
          const ctx = c.getContext('2d')
          ctx.drawImage(t.image, (i % 2) * (w + 12) + 6, (i >> 1) * (w + 12) + 6, w, w, 0, 0, w, w)
          const data = ctx.getImageData(0, 0, w, w).data
          let pixels = w * w,
            lum = new Float32Array(pixels),
            mean = 0
          for (let p = 0; p < pixels; p++) {
            let val = (data[p * 4] + 2 * data[p * 4 + 1] + data[p * 4 + 2]) * 0.25
            lum[p] = val
            mean += val / pixels
          }
          let sum = 0
          for (let p = 0; p < pixels; p++) sum += (lum[p] - mean) ** 2
          const contrast = Math.max(1, Math.sqrt(sum / pixels))
          // RG encodes the height gradient; B encodes both fibres and pores.
          const texels = new Uint8ClampedArray(pixels * 4)
          for (let y = 0; y < w; y++)
            for (let x = 0; x < w; x++) {
              let k = y * w + x,
                j = 4 * k
              const di = lum[y * w + Math.min(w - 1, x + 1)] - lum[y * w + Math.max(0, x - 1)]
              const dj = lum[Math.min(w - 1, y + 1) * w + x] - lum[Math.max(0, y - 1) * w + x]
              texels[j] = 128 - (48 * di) / contrast
              texels[j + 1] = 128 - (48 * dj) / contrast
              texels[j + 2] = 128 + (42 * (lum[k] - mean)) / contrast
              texels[j + 3] = 255
            }
          const tile = new T.DataTexture(new Uint8Array(texels.buffer), w, w)
          tile.wrapS = tile.wrapT = T.MirroredRepeatWrapping
          tile.anisotropy = 8
          tile.generateMipmaps = true
          tile.minFilter = T.LinearMipmapLinearFilter
          tile.magFilter = T.LinearFilter
          tile.needsUpdate = true
          textures[key] = tile
        }
        t.dispose()
      } else {
        t.colorSpace = T.SRGBColorSpace
        t.anisotropy = 8
        t.wrapT = t.wrapS = T.MirroredRepeatWrapping
        textures[name] = t
      }
    })
  )
  delete window.officeMaps
}

// The three vertical/horizontal projections are measured in metres. Derivatives
// filter the weave as it recedes to a fraction of a pixel across the aisle.
export function surfaceDetail(s, kind, material) {
  if (
    kind === 'tile' ||
    kind === 'pane' ||
    material.transparent ||
    material.emissiveMap ||
    material.alphaTest
  )
    return
  let blind = material.userData.blind
  const mode = blind
    ? 'shade'
    : kind === 'desk'
      ? 'laminate'
      : material.userData.nylon
        ? 'nylon'
        : 'plastic'
  if (mode === 'plastic' && (material.map || material.bumpMap)) return
  s.uniforms.relief = { value: textures[mode] }
  s.fragmentShader =
    'uniform sampler2D relief;\n' +
    s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
    #include <normal_fragment_maps>
    vec3 wn = transformDirectionByInverseViewMatrix(normal,viewMatrix);
    vec3 axis = abs(wn);
    vec3 wp = vMetres;
    vec3 uDir=axis.x>axis.z && axis.x>axis.y?vec3(0,0,1):vec3(1,0,0);
    vec3 vDir=axis.y>max(axis.x,axis.z)?vec3(0,0,1):vec3(0,1,0);
    vec2 coord=vec2(dot(wp,uDir),dot(wp,vDir));
    vec3 micro=texture2D(relief,coord*${{ shade: '7.2', nylon: '10.2', laminate: '3.85', plastic: '5.4' }[mode]}).rgb*2.-1.;
    float weight=${mode === 'plastic' ? '(1.-smoothstep(.73,.9,roughnessFactor))*(1.-metalnessFactor*.8)' : '1.'};
    vec3 fibreNormal=micro.x*uDir+micro.y*vDir;
    float grain=weight*micro.b;
    normal=normalize(normal+(mat3(viewMatrix)*fibreNormal)*weight*${{ shade: '.165', nylon: '.15', laminate: '.019', plastic: '.041' }[mode]});
    roughnessFactor=clamp(roughnessFactor+grain*.12,.085,1.);
    diffuseColor.rgb*=1.+grain*${{ shade: '.39', nylon: '.36', laminate: '.05', plastic: '.081' }[mode]};
    ${
      blind
        ? `
    // Through-light reaches the inner edge of the shade and its bottom hem.
    float edge=1.-smoothstep(.0,.046,min(vShadeUV.x,1.-vShadeUV.x));
    float hem=1.-smoothstep(.0,.071,vShadeUV.y);
    float fold=sin(dot(coord,vec2(42.,1.24))+sin(coord.x*16.))*.014;
    totalEmissiveRadiance*=vec3(1.)*(.91+.16*(1.-vShadeUV.y)+.68*edge+.33*hem+grain*.54+fold);
    diffuseColor.rgb*=1.+fold+edge*.19;
    `
        : ''
    }
    `
    )
  s.vertexShader =
    'varying vec3 vMetres; varying vec2 vShadeUV;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvMetres=position;vShadeUV=uv;'
    )
  s.fragmentShader = 'varying vec3 vMetres; varying vec2 vShadeUV;\n' + s.fragmentShader
}
