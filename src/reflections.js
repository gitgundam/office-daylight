import * as T from 'three'

// Real mirrored cameras for the polished tiles, laminate worktops and the
// closest glass partition. Only the main view samples the secondary reflections.
export function reflections(camera, size) {
  const reflected = camera.clone()
  const target = (samples) =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      samples
    })
  const tile = target(matchMedia('(pointer:coarse)').matches ? 0 : 4),
    top = target(0),
    pane = target(0)
  let floor, desks
  const glass = []
  const mainPass = { value: false },
    glassAxis = { value: 0 }
  const clip = new T.Plane(),
    plane = new T.Vector4(),
    q = new T.Vector4()
  const axisX = new T.Vector3(1, 0, 0),
    axisY = new T.Vector3(0, 1, 0),
    axisZ = new T.Vector3(0, 0, 1)
  function renderMirror(renderer, scene, rt, axis, k) {
    reflected.copy(camera)
    const c = reflected
    const pos = c.position,
      r = c.rotation
    r.z = -r.z
    if (axis === axisY) {
      pos.y = 2 * k - pos.y
      r.x = -r.x
    } else if (axis === axisX) {
      pos.x = 2 * k - pos.x
      r.y = -r.y
    } else {
      pos.z = 2 * k - pos.z
      r.y = Math.PI - r.y
    }
    c.updateMatrixWorld()
    // Move the near clip plane onto the reflective surface. A chair leg below
    // desk level cannot appear as a reflection in the worktop.
    if (rt !== tile) {
      clip.set(axis, -k - 0.001).applyMatrix4(c.matrixWorldInverse)
      plane.set(...clip.normal, clip.constant)
      const e = c.projectionMatrix.elements
      q.set(Math.sign(plane.x) / e[0], Math.sign(plane.y) / e[5], -1, (1 + e[10]) / e[14])
      plane.multiplyScalar(2 / plane.dot(q))
      e[2] = plane.x
      e[6] = plane.y
      e[10] = plane.z + 1
      e[14] = plane.w
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    }
    // Neither reflection can be sampled above the reflected horizon.
    // Keep a margin for filter footprints and pitched or rolled phone views.
    if (axis === axisY) {
      const sy =
        0.5 -
        (0.5 * Math.tan(r.x)) / Math.tan((c.fov * Math.PI) / 360) -
        Math.abs(Math.sin(r.z)) * c.aspect * 0.55
      const bottom = Math.max(0, Math.min(rt.height - 1, Math.floor(sy * rt.height) - 22))
      rt.scissorTest = true
      rt.scissor.set(0, bottom, rt.width, rt.height - bottom)
    }
    renderer.setRenderTarget(rt)
    renderer.render(scene, c)
  }
  function draw(renderer, scene) {
    mainPass.value = false
    floor.visible = false
    renderMirror(renderer, scene, tile, axisY, 0)
    desks.visible = false
    renderMirror(renderer, scene, top, axisY, 0.75)
    desks.visible = true
    const { x, z } = camera.position
    const dx = -Math.sin(camera.rotation.y),
      dz = -Math.cos(camera.rotation.y)
    const meeting = z > -21.47 && z < -18.5 && x < 3.3 && dz < 0.72
    const lobby = x > 0 && x < 5.8 && dx < 0.35 && (Math.abs(z - 1.61) < 3.85 || Math.abs(z + 12.53) < 3.85)
    glassAxis.value = meeting ? 2 : lobby ? 1 : 0
    if (meeting || lobby) {
      for (let sheet of glass) sheet.visible = false
      renderMirror(renderer, scene, pane, meeting ? axisZ : axisX, meeting ? -21.47 : 0)
      for (let sheet of glass) sheet.visible = true
    }
    floor.visible = true
    mainPass.value = true
  }
  function resize() {
    for (let [rt, f] of [
      [tile, 0.81],
      [top, 0.48],
      [pane, 0.52]
    ])
      rt.setSize(Math.ceil(size.x * f), Math.ceil(size.y * f))
  }
  function material(m) {
    const flags = m.material.userData
    if (flags.floor) {
      floor = m
      return 'tile'
    }
    if (flags.desk) {
      desks = m
      return 'desk'
    }
    if (flags.interiorGlass) {
      glass.push(m)
      return 'pane'
    }
    return 'room'
  }
  function shader(s, kind) {
    if (kind === 'room') return
    const isPane = kind === 'pane'
    s.uniforms.mirror = { value: isPane ? pane.texture : kind === 'tile' ? tile.texture : top.texture }
    s.uniforms.resolution = { value: size }
    s.uniforms.mainPass = mainPass
    s.uniforms.glassAxis = glassAxis
    let code =
      kind === 'tile'
        ? `
      st.y=1.-st.y;
      vec3 tilt=mat3(viewMatrix)*vec3(polishSlope.x,0.,polishSlope.y);
      st+=clamp(vec2(tilt.x,-tilt.y)*vec2(.77,1.37),vec2(-.012),vec2(.012));
      float fresnel=.049+.89*pow(1.-mu,4.8);
      vec3 reflected=textureLod(mirror,st,clamp(.62+.32*mu+polishBlur,0.,1.7)).rgb;
      // The off-axis specular return of narrow LED diffusers falls
      // off faster than that of open windows.
      reflected=min(reflected,vec3(4.85));
      // Replace the specular environment probe with the local view instead
      // of adding the window highlight twice.
      vec3 baseLight=max(outgoingLight-reflectedLight.indirectSpecular,vec3(0.));
      outgoingLight=mix(baseLight,reflected,fresnel*(1.-joint*.88));`
        : isPane
          ? `
      if((glassAxis==1 && abs(worldN.x)>.99) || (glassAxis==2 && abs(worldN.z)>.99)){
        st.x=1.-st.x;
        vec3 reflection=textureLod(mirror,st,.6).rgb;
        float f=.065+.57*pow(1.-mu,4.);
        float alpha=diffuseColor.a;
        diffuseColor.a=alpha*(1.-f)+f;
        outgoingLight=mix(outgoingLight,reflection,f/diffuseColor.a);
      }`
          : `
      if(worldN.y>.99){
        st.y=1.-st.y;
        vec3 reflection=textureLod(mirror,st,2.8).rgb;
        outgoingLight=mix(outgoingLight,min(vec3(2.7),reflection),.032+.16*pow(1.-mu,4.));
      }`
    s.fragmentShader =
      `
      uniform sampler2D mirror;
      uniform vec2 resolution;
      uniform bool mainPass;
      uniform int glassAxis;
    ` +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      if(mainPass){
        vec2 st=gl_FragCoord.xy/resolution;
        vec3 worldN=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        float mu=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        ${code}
      }
      #include <opaque_fragment>`
      )
  }
  return {
    draw,
    resize,
    material,
    shader
  }
}
