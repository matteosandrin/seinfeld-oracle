import * as T from 'three'

// Use the color mip chain for halation. Keep the near objects and the CRT in focus.
export function lens(renderer, camera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1),
    colorSpace: T.SRGBColorSpace,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const size = new T.Vector2()
  const uniforms = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    near: { value: camera.near },
    far: { value: camera.far },
    approach: { value: 0 },
    capture: { value: 0 },
    zoom: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main(){
        st = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame, depth;
      uniform float near, far, approach, capture, zoom;

      void main(){
        float z = texture2D(depth,st).x;
        float d = near*far/(far-z*(far-near));
        float lod = smoothstep(4.5,7.,d)*mix(.05,.48,approach);
        lod += capture*smoothstep(.46,1.,d)*1.32;
        vec3 col = textureLod(frame,st,lod).rgb;
        vec3 light = .45*textureLod(frame,st,3.).rgb
                   + .33*textureLod(frame,st,4.5).rgb
                   + .22*textureLod(frame,st,6.).rgb;
        float strength = 1. - .89*zoom;
        col += light * (vec3(.13,.105,.095)+.23*smoothstep(.26,.87,light))*strength;
        vec2 p = st * 2. - 1.;
        col *= 1. - .27*dot(p,p)*strength;
        col = linearToOutputTexel(vec4(col,1.)).rgb;
        vec3 printColor = col * vec3(1.01,.986,.943) + vec3(.047,.038,.044)*(1.-col);
        float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        gl_FragColor = vec4(mix(col, printColor + .023*grain,strength),1.);
      }`,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  screen.frustumCulled = false
  return (scene, zoom, approach, closeUp, turning) => {
    renderer.getDrawingBufferSize(size)
    // Limit the pixel count while the camera moves.
    const moving = turning || (approach > 0 && approach < 1)
    const scale = moving ? Math.min(1, Math.sqrt(864000 / (size.x * size.y))) : 1
    target.setSize(Math.round(size.x * scale), Math.round(size.y * scale))
    uniforms.zoom.value = zoom
    uniforms.approach.value = approach
    uniforms.capture.value = closeUp ? 1 : 0
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, camera)
  }
}
