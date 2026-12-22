// Measures where the drawn ground rises above the drawn stream and pool banks, then photographs the worst spots.
// Prints, per bank mesh, how many of the sampled points have ground above the bank and by how much (world units).
// The bank material's depth offset hides about 0.07, so "over 0.07" is what shows on screen. Expect 0 there.
export default async ({ page, shot, cam, clan }) => {
  await page.evaluate(() => { window.__game.simulation.timeOfDay = 11 })
  const report = await page.evaluate(() => {
    const g = window.__game
    const grounds = g.moveSurfaceMeshes.filter((m) => m.geometry.getAttribute('color') && m.geometry.getIndex()).map((m) => {
      const p = m.geometry.getAttribute('position'); let stride = 1
      while (stride < p.count && p.getX(stride) === p.getX(0)) stride += 1
      const cols = p.count / stride
      return { p, stride, cols, minX: p.getX(0), dx: (p.getX(p.count - 1) - p.getX(0)) / (cols - 1) }
    })
    const bary = (p, a, b, c, x, z) => {
      const ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c)
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return null
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v
      return u >= -1e-6 && v >= -1e-6 && w >= -1e-6 ? u * p.getY(a) + v * p.getY(b) + w * p.getY(c) : null
    }
    const groundY = (x, z) => {
      let best = null
      for (const G of grounds) {
        const i = Math.floor((x - G.minX) / G.dx); if (i < 0 || i >= G.cols - 1) continue
        const t = (x - (G.minX + i * G.dx)) / G.dx, r0 = i * G.stride, r1 = (i + 1) * G.stride, last = G.stride - 1
        const s = G.p.getZ(r0) + (G.p.getZ(r1) - G.p.getZ(r0)) * t, n = G.p.getZ(r0 + last) + (G.p.getZ(r1 + last) - G.p.getZ(r0 + last)) * t
        const k0 = Math.floor(((z - s) / (n - s)) * last)
        for (const k of [k0, k0 - 1, k0 + 1]) {
          if (k < 0 || k >= last) continue
          const a = r0 + k, b = r1 + k, c = r1 + k + 1, d = r0 + k + 1
          const y = bary(G.p, a, b, d, x, z) ?? bary(G.p, b, c, d, x, z)
          if (y !== null) { best = best === null ? y : Math.max(best, y); break }
        }
      }
      return best
    }
    const out = grounds.map((G) => ({ groundGrid: { columns: G.cols, rows: G.stride, columnSpacing: +G.dx.toFixed(3), rowSpacing: +Math.abs((G.p.getZ(Math.floor(G.cols / 2) * G.stride + 1) - G.p.getZ(Math.floor(G.cols / 2) * G.stride))).toFixed(3) }, worst: { over: -1 } }))
    const banks = g.moveSurfaceMeshes.filter((m) => m.material === g.waterBankMaterial)
    const weights = []; const N = 4
    for (let i = 0; i <= N; i += 1) for (let j = 0; j <= N - i; j += 1) weights.push([i / N, j / N, 1 - (i + j) / N])
    banks.forEach((mesh, meshIndex) => {
      const p = mesh.geometry.getAttribute('position'), index = mesh.geometry.getIndex()
      let samples = 0, above = 0, visible = 0, worst = { over: -Infinity }
      for (let t = 0; t < index.count; t += 3) {
        const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2)
        for (const [u, v, w] of weights) {
          const x = u * p.getX(a) + v * p.getX(b) + w * p.getX(c), z = u * p.getZ(a) + v * p.getZ(b) + w * p.getZ(c)
          const y = u * p.getY(a) + v * p.getY(b) + w * p.getY(c), ground = groundY(x, z)
          if (ground === null) continue
          samples += 1; const over = ground - y
          if (over > 0) above += 1
          if (over > 0.07) visible += 1
          if (over > worst.over) worst = { over: +over.toFixed(3), x: +x.toFixed(2), z: +z.toFixed(2) }
        }
      }
      out.push({ meshIndex, triangles: index.count / 3, samples, above, visible, worst })
    })
    return out
  })
  for (const r of report) console.log('bank', JSON.stringify(r))
  const worst = report.filter((r) => r.worst.over > 0).sort((l, r) => r.worst.over - l.worst.over).slice(0, Number(process.env.WORST_SHOTS ?? 3))
  for (const r of worst) { await cam({ x: r.worst.x, z: r.worst.z, zoom: 2.4 }); await page.waitForTimeout(2500); await shot(`bank-${r.meshIndex}`) }
}
