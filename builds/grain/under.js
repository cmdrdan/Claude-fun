/* The dark patch under whoever stands there. The sun draws shadows; this is for the shade, for rooms and for grey days, where somebody without it would hang a hand's width over the floor. */
(function (root) {
'use strict';
const { THREE: T, Ink: I, Land: L, Game: G } = root, N = 56, FAR = 34;
let mesh = null, at = null, how = null; function build(scene) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); at = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); how = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); at.setUsage(T.DynamicDrawUsage); how.setUsage(T.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('how', how); g.instanceCount = 0;
  mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uSnow: I.U.uSnow },
    vertexShader: `attribute vec4 at,how; varying vec2 v; varying float a; void main(){ v=position.xz; float c=cos(at.w), s=sin(at.w); vec2 p=vec2(position.x*how.x,position.z*how.x*1.12); p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c); a=how.w; gl_Position=projectionMatrix*viewMatrix*vec4(at.x+p.x,at.y+.014+p.x*how.y+p.y*how.z,at.z+p.y,1.); }`,
    fragmentShader: `uniform float uSnow; varying vec2 v; varying float a; void main(){ float r=dot(v,v), k=(exp(-r*3.4)-.034)*a; if(k<.006) discard; gl_FragColor=vec4(mix(vec3(.035,.032,.05),vec3(.10,.13,.24),min(1.,uSnow*1.2)),k); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'under'; mesh.userData.noShade = true; scene.add(mesh);
}
G.ready.push(build);
const seen = new Set(); G.every(() => {
  if (!mesh) return; let n = 0; const c = G.cam ? G.cam.position : G.me, P = root.People, zone = G.me.zone; seen.clear();
  const put = (g, r, k, z = 0) => { if (n >= N || !g || !g.visible || seen.has(g) || z !== zone) return; seen.add(g); const p = g.position, d = Math.hypot(p.x - c.x, p.z - c.z); if (d > FAR) return; let y = p.y, sx = 0, sz = 0; if (!zone) { const h = L.h(p.x, p.z); if (y < h + .12 && y > h - .3) { const e = r * .8; y = h; sx = (L.h(p.x + e, p.z) - L.h(p.x - e, p.z)) / (2 * e); sz = (L.h(p.x, p.z + e) - L.h(p.x, p.z - e)) / (2 * e); if (L.depth(p.x, p.z) > .03) return; } } const i = n++ * 4, A = at.array, H = how.array; A[i] = p.x; A[i + 1] = y; A[i + 2] = p.z; A[i + 3] = g.rotation.y; H[i] = r; H[i + 1] = sx; H[i + 2] = sz; H[i + 3] = k * Math.min(1, (FAR - d) / 8); };
  const F = root.Folk && root.Folk.folk; if (F) for (const k in F) put(F[k].g, .52, .62, F[k].zone || 0); if (P) { for (const p of P.list) put(p.g, .52, .62, p.zone || 0); for (const b of P.brass) put(b.g, .56, .66); for (const b of P.beasts) put(b.g, b.kind === 'sheep' ? .62 : b.kind === 'cat' ? .24 : .20, .6); }
  mesh.geometry.instanceCount = n; mesh.visible = n > 0; if (n) { at.needsUpdate = true; how.needsUpdate = true; }
});
root.Under = { get n() { return mesh ? mesh.geometry.instanceCount : 0; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);
