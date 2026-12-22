// What the draw calls are made of: meshes grouped by the top-level scene child they hang under, and by material.
export default async ({ page, clan }) => {
  const r = await page.evaluate(() => {
    const g = window.__game, byTop = {}, byMat = {}, objKinds = {}
    const idOf = new Map(); for (const [id, v] of g.objectVisuals ?? []) idOf.set(v.root ?? v, id)
    const snap = g.simulation.getSnapshot(); const kindOf = new Map(snap.objects.map((o) => [o.id, o.kind + (o.rockVariant ? '/' + o.rockVariant : '') + (o.markerVariant ? '/' + o.markerVariant : '')]))
    const vis = (o) => { if (o.layers.mask === 2) return false; for (let n = o; n; n = n.parent) if (!n.visible) return false; return true }
    let total = 0, visible = 0, shadowCasters = 0, instanced = 0
    for (const top of g.scene.children) {
      let n = 0, tris = 0, cast = 0
      top.traverse((o) => { if ((o.isMesh || o.isLine || o.isPoints) && vis(o)) { n++; total++; if (o.castShadow) { cast++; shadowCasters++ } if (o.isInstancedMesh) instanced++; const geo = o.geometry; tris += (geo.index ? geo.index.count : geo.attributes.position?.count ?? 0) / 3; const m = Array.isArray(o.material) ? o.material[0] : o.material; const key = m.type + '#' + (m.color?.getHexString?.() ?? '') ; byMat[key] = (byMat[key] ?? 0) + 1 } })
      const id = idOf.get(top); const label = id ? 'object:' + (kindOf.get(id) ?? '?') : (top.name || top.type + (top.isMesh ? '' : '(' + top.children.length + ')'))
      const e = (byTop[label] ??= { groups: 0, meshes: 0, ktris: 0, cast: 0 }); e.groups++; e.meshes += n; e.ktris += tris / 1000; e.cast += cast
    }
    const top = Object.entries(byTop).sort((a, b) => b[1].meshes - a[1].meshes).slice(0, 28).map(([k, v]) => `${k}: ${v.meshes} meshes in ${v.groups} groups, ${v.ktris.toFixed(0)}k tris, ${v.cast} cast`)
    const mats = Object.keys(byMat).length
    const lights = []; g.scene.traverse((o) => { if (o.isLight) lights.push(`${o.type} cast=${o.castShadow} map=${o.shadow?.mapSize?.x ?? '-'}`) })
    const catLeft = {}; for (const v of g.catVisuals.values()) v.root.traverse((o) => { if (o.isMesh && vis(o)) { const m = o.material; const k = `${o.geometry.type} ${m.transparent ? 'transparent' : 'opaque'} op=${m.opacity.toFixed(2)} rough=${m.roughness} parent=${o.parent === v.head ? 'head' : o.parent === v.body ? 'body' : o.parent === v.root ? 'root' : o.parent?.type}`; catLeft[k] = (catLeft[k] ?? 0) + 1 } })
    const preyLeft = {}; for (const v of g.preyVisuals.values()) v.root.traverse((o) => { if (o.isMesh && vis(o)) { const m = o.material; const k = `${o.geometry.type} ${m.transparent ? 'transparent' : 'opaque'} rough=${m.roughness} metal=${m.metalness} flat=${m.flatShading} emis=${m.emissive?.getHexString?.()}`; preyLeft[k] = (preyLeft[k] ?? 0) + 1 } })
    return { catLeft, preyLeft, total, shadowCasters, instanced, distinctMaterialColours: mats, uniqueMaterials: (() => { const s = new Set(); g.scene.traverse((o) => { if (o.material) s.add(o.material) }); return s.size })(), lights, pixelRatio: g.renderer.getPixelRatio(), cats: g.catVisuals.size, prey: g.preyVisuals?.size, top }
  })
  console.log('CENSUS', clan, JSON.stringify(r, null, 1))
}
