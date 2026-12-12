// Keep the WebGL render and exposure pipeline identical on all displays. On
// extended-range screens use a WebGPU swap chain as the final presentation
// surface. When possible both sides of the WebGL -> WebGPU copy remain
// floating point. EXR always reads the linear lighting buffer before exposure.
export async function displayOutput(app, force = false) {
  if (!navigator.gpu || (!force && !matchMedia('(dynamic-range: high)').matches)) return false
  const surface = document.createElement('canvas')
  const context = surface.getContext('webgpu')
  if (!context) return false
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) return false
  const device = await adapter.requestDevice()
  const format = 'rgba16float'
  context.configure({ device, format, alphaMode: 'opaque', toneMapping: { mode: 'extended' } })
  if (context.getConfiguration?.()?.toneMapping?.mode !== 'extended') {
    context.unconfigure()
    device.destroy()
    return false
  }
  const canvas = app.renderer.domElement
  const gl = app.renderer.getContext()
  const shader = device.createShaderModule({
    code: `
    @group(0) @binding(0) var image: texture_2d<f32>;
    @group(0) @binding(1) var<uniform> linearInput: u32;
    @vertex fn vert(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
      let uv=vec2f(f32((i<<1u)&2u), f32(i&2u));
      return vec4f(uv*2.-1.,0.,1.);
    }
    @fragment fn frag(@builtin(position) p:vec4f) -> @location(0) vec4f {
      let c=textureLoad(image,vec2i(p.xy),0).rgb;
      // The canvas color space is extended sRGB, even on a float surface.
      let linear=select(4.*c*c,c,linearInput==1u);
      let srgb=select(1.055*pow(linear,vec3f(1./2.4))-.055,12.92*linear,linear<vec3f(.0031308));
      return vec4f(min(srgb,vec3f(1.8248)),1.);
    }
  `
  })
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module: shader, entryPoint: 'vert' },
    fragment: { module: shader, entryPoint: 'frag', targets: [{ format }] }
  })
  let input, group
  const precision = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM
  })
  surface.id = 'high-range'
  surface.setAttribute('aria-hidden', 'true')
  canvas.after(surface)
  function fallback() {
    if (!surface.isConnected) return
    surface.remove()
    if (app.post.uniforms.floatBuffer.value) gl.drawingBufferStorage(gl.RGBA8, canvas.width, canvas.height)
    app.post.resizeBuffer = null
    app.post.uniforms.extended.value = false
    app.post.present = null
    app.draw()
  }
  device.lost.then(fallback)
  device.addEventListener('uncapturederror', fallback)
  app.post.uniforms.extended.value = true
  app.post.resizeBuffer = () => {
    let useFloat = false
    if (typeof gl.drawingBufferStorage === 'function' && gl.getExtension('EXT_color_buffer_float')) {
      gl.drawingBufferStorage(gl.RGBA16F, canvas.width, canvas.height)
      useFloat = gl.getError() === gl.NO_ERROR && gl.getParameter(gl.RED_BITS) === 16
    }
    app.post.uniforms.floatBuffer.value = useFloat
    device.queue.writeBuffer(precision, 0, Uint32Array.of(useFloat ? 1 : 0))
    input?.destroy()
    input = null
  }
  app.post.resizeBuffer()
  app.post.present = () => {
    const { width, height } = canvas
    try {
      if (!input || width !== surface.width || height !== surface.height) {
        surface.width = width
        surface.height = height
        input?.destroy()
        input = device.createTexture({
          size: [width, height],
          format: app.post.uniforms.floatBuffer.value ? 'rgba16float' : 'rgba8unorm',
          usage:
            GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT
        })
        group = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: input.createView() },
            { binding: 1, resource: { buffer: precision } }
          ]
        })
      }
      device.queue.copyExternalImageToTexture({ source: canvas }, { texture: input }, [width, height])
      const command = device.createCommandEncoder()
      const pass = command.beginRenderPass({
        colorAttachments: [
          { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }
        ]
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.draw(3)
      pass.end()
      device.queue.submit([command.finish()])
    } catch {
      fallback()
    }
  }
  app.draw()
  return true
}

export async function saveEXR(app) {
  const { EXRExporter } = await import('three/addons/exporters/EXRExporter.js')
  const buffer = await new EXRExporter().parse(app.renderer, app.hdr)
  const url = URL.createObjectURL(new Blob([buffer], { type: 'image/x-exr' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'Office-10AM.exr'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 15000)
}
