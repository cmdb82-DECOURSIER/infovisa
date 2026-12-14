import { WebGLRenderer, Scene, Mesh, PlaneGeometry, OrthographicCamera, ShaderMaterial, TextureLoader, RepeatWrapping } from 'three'

// Perspective ray/sphere intersection, with the same camera as project() in globe.js.
// The texture packs terrain / artificial lights / cloud cover into R / G / B.
const fragmentShader = `
uniform sampler2D atlas;
uniform vec2 center;
uniform float cameraDistance;
uniform float pixel;
varying vec2 point;

void main() {
  vec2 p = point * 1.18;
  float r = length(p);
  vec2 edge = p / max(.001, r);
  float daylight = max(0., dot(edge, vec2(-.66,.75)));
  float sunrise = pow(daylight, 9.);
  float halo = .22 + .62 * daylight + .18 * sunrise;
  float distanceToEdge = abs(r - 1.);
  vec3 air = vec3(.24,.56,1.) * (exp(-distanceToEdge*55.)*.38 + exp(-distanceToEdge*19.)*.1)
           + vec3(.68,.85,1.) * exp(-distanceToEdge*300.) * .79;
  vec3 sky = air * halo;
  if(r > 1. + pixel) {
    gl_FragColor = vec4(sky, clamp(2.*sky.b, 0.,1.));
    return;
  }
  float d = cameraDistance;
  float f = inversesqrt(d*d-1.);
  float t = (d - sqrt(max(0.,1.-r*r))) / (1. + r*r*f*f);
  vec3 n = vec3(p*f*t, d-t);
  float c=cos(center.y), s=sin(center.y);
  vec3 sphere = vec3(n.x, n.y*c+n.z*s,n.z*c-n.y*s);
  vec2 coord = vec2(.5 + (atan(sphere.x,sphere.z)+center.x)/6.2831853,
                    .5 + asin(clamp(sphere.y,-1.,1.))/3.14159265);
  vec3 data = texture2D(atlas,coord,-.45).rgb;
  float terrain = data.r;
  float cloud = data.b;
  float sunlight = dot(n, normalize(vec3(-.72,.8,-.25)));
  float shade = smoothstep(-.65,.98,sunlight);
  float sun = pow(max(.0,sunlight),3.);
  vec3 ocean = vec3(.010,.018,.033) + shade*vec3(.035,.075,.14);
  vec3 land = vec3(.05,.064,.086) + vec3(.15,.16,.17)*sqrt(terrain);
  vec3 surface = mix(ocean,land*(.5+shade*.85),smoothstep(.078,.22,terrain));
  surface += vec3(.46,.59,.78)*cloud*(.099+.32*shade+.23*sun);
  surface += vec3(.24,.42,.8)*sun*.27;

  // Low mip levels bloom around dense cities without a second framebuffer.
  float light = max(0., data.g - .018);
  float bloom = max(0., texture2D(atlas,coord,2.).g-.01);
  float haze = max(0., texture2D(atlas,coord,4.).g-.01);
  vec3 gold = vec3(1.,.51,.19)*light*2.7 + vec3(.4,.6,.75)*light*light;
  gold += vec3(1.,.4,.09) * (bloom*.58 + haze*.38);
  float lightGain = mix(.36, 1., smoothstep(.015,.38,d-1.));
  surface += gold * (.98-cloud*.15) * (.79+.21*shade) * lightGain;
  surface = surface * (1.-.52*smoothstep(.86,1.,r));
  surface += halo*vec3(.19,.42,.79)*exp(-distanceToEdge*19.)*.62;
  surface += sky;
  float blend = smoothstep(1.-pixel,1.+pixel,r);
  gl_FragColor = vec4(mix(surface,sky,blend),1.);
}`

export async function makeEarth(canvas) {
  const renderer = new WebGLRenderer({canvas, alpha:true, antialias:false, powerPreference:'low-power'})
  const size = matchMedia('(max-width: 700px)').matches || renderer.capabilities.maxTextureSize < 4096 ? 2048 : 4096
  const texture = await new TextureLoader().loadAsync('/assets/textures/earth-'+size+'.jpg')
  texture.wrapS = RepeatWrapping
  const scene = new Scene()
  const camera = new OrthographicCamera(-1,1,1,-1,.1,3)
  camera.position.z = 1
  const uniforms = { atlas:{value:texture}, center:{value:[0,0]}, cameraDistance:{value:2.5}, pixel:{value:.001} }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 point; void main(){point=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader,
  })
  scene.add(new Mesh(new PlaneGeometry(2,2),material))
  let resolution = 0
  return (lon,lat,d,diameter) => {
    const next = Math.min(2050,Math.round(diameter*1.18*Math.min(devicePixelRatio,2)))
    if(next!==resolution){
      renderer.setSize(next,next,false)
      resolution=next
      uniforms.pixel.value=1.3/resolution
    }
    uniforms.center.value[0]=lon
    uniforms.center.value[1]=lat
    uniforms.cameraDistance.value=d
    renderer.render(scene,camera)
  }
}
