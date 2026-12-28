import * as THREE from 'three';
const query=new URLSearchParams(location.search);
const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<800;
export let lite=false;
export function makeRenderer(canvas,alpha=false){
  const renderer=new THREE.WebGLRenderer({canvas,alpha,antialias:false,powerPreference:'high-performance'});
  const gl=renderer.getContext(), info=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
  lite=query.get('quality')==='lite'||(navigator.deviceMemory<=4&&mobile)||/swiftshader|llvmpipe|software|basic render|softpipe/i.test(gpu)
  if(query.get('quality')==='lite')document.querySelectorAll('a[href^="showroom.html"],a[href="./index.html"]').forEach(a=>{const url=new URL(a.href);url.searchParams.set('quality','lite');a.href=url.href})
  document.documentElement.dataset.quality=lite?'lite':mobile?'mobile':'full';
  return renderer
}
export function fileFor(url){
  if(lite)return './lite-'+url.slice(2,6)+'.glb'
  if(mobile&&/^\.\/202[15]/.test(url))return './mobile-'+url.slice(2,6)+'.glb'
  return url
}
export function preloadModel(url){
 const l=document.createElement('link');l.rel='preload';l.href=fileFor(url);l.as='fetch';l.crossOrigin='anonymous';document.head.append(l)
}
const simple=new WeakMap()
export function lighten(root,trim=false){
 if(!lite&&!trim)return
 root.traverse(o=>{
   if(!o.isMesh||o.material.isMeshBasicMaterial||o.material.isShaderMaterial)return
   const old=o.material
   if(!lite&&(!old.name||old.transparent||old.alphaTest>0||old.emissiveIntensity>1))return
   if(!simple.has(old)){
     const mat=new THREE.MeshBasicMaterial({side:old.side,transparent:old.transparent,depthWrite:old.depthWrite,alphaTest:old.alphaTest,map:old.map||null})
     mat.color=old.emissiveIntensity>1&&old.emissive?.getHex()?old.emissive:old.color
     if(old.name==='')mat.color=old.color
     const shine=old.clearcoat>.5?.55:old.metalness>.35?.22:.06
     mat.onBeforeCompile=shader=>{
       shader.uniforms.gloss={value:shine}
       shader.vertexShader='varying vec2 reflection;uniform float gloss;\n'+shader.vertexShader.replace('#include <project_vertex>',`
         #include <project_vertex>
         vec3 N=normalize(normalMatrix*normal);
         vec3 V=normalize(-mvPosition.xyz);
         vec3 R=reflect(-V,N);
         float sky=smoothstep(.22,.38,R.y)*(1.-smoothstep(.41,.6,R.y));
         float edge=pow(1.-abs(dot(N,V)),3.);
         float bright=pow(max(0.,dot(R,normalize(vec3(-.6,.65,.45)))),12.);
         reflection=vec2(.34+.68*max(0.,dot(N,vec3(-.38,.8,.44)))+.11*N.y,gloss*(sky*.46+edge*.65+bright));
       `)
       shader.fragmentShader='varying vec2 reflection;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=outgoingLight*reflection.x+vec3(reflection.y);
          #include <opaque_fragment>
       `)
     }
     old.addEventListener('dispose',()=>mat.dispose())
     simple.set(old,mat)
   }
   o.material=simple.get(old)
   o.material.opacity=old.opacity
 })
}

