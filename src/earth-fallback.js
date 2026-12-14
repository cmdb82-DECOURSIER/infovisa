// Canvas fallback for browsers without WebGL2. Use the same camera, packed
// texture and lighting as earth.js so pins and country picking still line up.
const clamp = x => Math.min(1, Math.max(0, x))
function smooth(x) {
  const t = clamp(x)
  return t*t*(3-2*t)
}

async function loadAtlas() {
  const image = new Image()
  image.src = '/assets/textures/earth-2048.jpg'
  await image.decode()
  const buffer = document.createElement('canvas')
  const ctx = buffer.getContext('2d', {willReadFrequently:true})
  const read = size => {
    buffer.width = size
    buffer.height = size/2
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, size, size/2)
    return ctx.getImageData(0, 0, size, size/2).data
  }
  // Use the spare alpha channel for city glow from the two lower mip levels.
  const data = read(2048), blurred = read(512), haze = read(128)
  for (let y=0; y<1024; y++) {
    for (let x=0; x<2048; x++) {
      const a = blurred[4*((y>>2)*512+(x>>2))+1]
      const b = haze[4*((y>>4)*128+(x>>4))+1]
      data[4*(y*2048+x)+3] = .58*Math.max(0,a-2.55) + .38*Math.max(0,b-2.55)
    }
  }
  return data
}

function paint(frame, atlas, lon, lat, d) {
  const {width:size, data:out} = frame
  const lightGain=.36+.64*smooth((d-1.015)/.365)
  const c=Math.cos(lat), s=Math.sin(lat), f=1/Math.sqrt(d*d-1)
  const scale=2.36/size, pixel=1.3/size
  const sunLength = Math.hypot(.72,.8,.25)
  for(let row=0; row<size; row++) {
    const y = 1.18-(row+.5)*scale
    for(let col=0; col<size; col++) {
      const x = (col+.5)*scale-1.18
      const i = (row*size+col)*4
      const rr=x*x+y*y, r=Math.sqrt(rr)
      const daylight=Math.max(0,(-.66*x+.75*y)/Math.max(.001,r))
      const halo=.22+.62*daylight+.18*daylight**9
      const edge=Math.abs(r-1), glow=Math.exp(-19*edge)*halo
      const air=.38*Math.exp(-55*edge)*halo+.1*glow
      const rim=.79*Math.exp(-300*edge)*halo
      let red=.24*air+.68*rim, green=.56*air+.85*rim, blue=air+rim
      let alpha=clamp(2*blue)
      if(r<=1+pixel) {
        // Inverse perspective projection. Canvas image data starts at the north pole.
        const t=(d-Math.sqrt(Math.max(0,1-rr)))/(1+rr*f*f)
        const nx=x*f*t, ny=y*f*t, nz=d-t
        const u=(lon+Math.atan2(nx,nz*c-ny*s))*1024/Math.PI+1023.5
        const v=clamp(.5-Math.asin(Math.max(-1,Math.min(1,ny*c+nz*s)))/Math.PI)*1024-.5
        const ix=Math.floor(u), iy=Math.max(0, Math.floor(v))
        const dx=u-ix, dy=Math.max(0,v-iy)
        const left=4*(iy*2048+(ix&2047)),right=4*(iy*2048+((ix+1)&2047))
        const step=iy<1023?8192:0
        const a=(1-dx)*(1-dy)/255, b=dx*(1-dy)/255, e=(1-dx)*dy/255, g=dx*dy/255
        const read = ch => atlas[left+ch]*a+atlas[right+ch]*b+
          atlas[left+step+ch]*e+atlas[right+step+ch]*g
        const terrain=read(0), light=Math.max(0,read(1)-.018), cloud=read(2), bloom=read(3)
        const sunlight=(-.72*nx+.8*ny-.25*nz)/sunLength
        const shade=smooth((sunlight+.65)/1.63), sun=Math.max(0,sunlight)**3
        const land=smooth((terrain-.078)/.142), soil=land*(.5+.85*shade)
        const height=Math.sqrt(terrain), ocean=1-land
        const cover=cloud*(.099+.32*shade+.23*sun)
        const power=(.98-cloud*.15)*(.79+.21*shade)*lightGain
        const attenuation=1-.52*smooth((r-.86)/.14)
        const mix=1-smooth((r-1+pixel)/(2*pixel))
        red+=mix*(.19*glow*.62+attenuation*(
          ocean*(.010+.035*shade)+soil*(.05+.15*height)+.46*cover+.24*sun*.27+
          power*(light*(2.7+.4*light)+bloom)))
        green+=mix*(.42*glow*.62+attenuation*(
          ocean*(.018+.075*shade)+soil*(.064+.16*height)+.59*cover+.42*sun*.27+
          power*(light*(.51*2.7+.6*light)+bloom*.4)))
        blue+=mix*(.79*glow*.62+attenuation*(
          ocean*(.033+.14*shade)+soil*(.086+.17*height)+.78*cover+.8*sun*.27+
          power*(light*(.19*2.7+.75*light)+bloom*.09)))
        alpha=1
      }
      out[i]=255*red
      out[i+1]=255*green
      out[i+2]=255*blue
      out[i+3]=255*alpha
    }
  }
}

export async function makeFallback(canvas) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D unavailable')
  const atlas = await loadAtlas()
  let frame, timer, last = -Infinity
  return (lon, lat, d, diameter) => {
    const now = performance.now()
    const size = Math.min(1100, Math.round(diameter*1.18*Math.min(devicePixelRatio,1.5)))
    const draw = resolution => {
      if (frame?.width !== resolution) {
        canvas.width = canvas.height = resolution
        frame = context.createImageData(resolution,resolution)
      }
      paint(frame,atlas,lon,lat,d)
      context.putImageData(frame,0,0)
    }
    // Keep dragging and inertia responsive, then resolve at display quality.
    clearTimeout(timer)
    if (now-last < 160 && size>352) {
      draw(352)
      timer = setTimeout(()=>draw(size), 160)
    } else draw(size)
    last = performance.now()
  }
}
