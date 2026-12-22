// Needs COUNT_PROGRAMS=1. Lists which objects make three.js re-resolve a shader during ordinary frames.
export default async ({ page, clan }) => {
  await page.evaluate(() => { const g = window.__game; g.simulation.nextWorldEventMs = 1e12; g.cameraFocus.set(0, 2.8, 0); g.cameraZoom = g.minimumCameraZoom; g.updateCameraTransform() })
  await page.waitForTimeout(3000)
  const r = await page.evaluate(() => new Promise((res) => { for (const k in window.__gp) delete window.__gp[k]; let f = 0; const t = () => { if (++f < 60) requestAnimationFrame(t); else res(Object.entries(window.__gp ?? {}).map(([k, v]) => [k, +(v / 60).toFixed(2)]).sort((a, b) => b[1] - a[1]).slice(0, 25)) }; requestAnimationFrame(t) }))
  console.log('CHURN', clan, 'per frame:'); for (const [k, v] of r) console.log('  ', v, k)
}
