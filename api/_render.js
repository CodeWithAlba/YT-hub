// Motor de montaje de Shorts: corta los clips en planos cortos, los pone en vertical,
// mete la voz en off por encima, la música muy baja y el título al principio.
// Sigue la «Receta de Short» de Alba: gancho con 3 planos de 1 s, luego un plano cada ~2 s,
// solo cortes limpios, sonidos reales de los clips por debajo de la voz.
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, rm, readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ffmpegPath from 'ffmpeg-static'

const W = 720, H = 1280, FPS = 30

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-nostdin', ...args])
    let err = ''
    p.stderr.on('data', (d) => { err += d.toString(); if (err.length > 200000) err = err.slice(-100000) })
    p.on('error', reject)
    p.on('close', (code) => (code === 0 ? resolve(err) : reject(new Error(`ffmpeg ${code}: ${err.slice(-1500)}`))))
  })
}

/** Duración y si tiene audio, leyendo lo que ffmpeg dice del archivo */
async function probe(file) {
  const out = await new Promise((resolve) => {
    const p = spawn(ffmpegPath, ['-hide_banner', '-i', file])
    let e = ''
    p.stderr.on('data', (d) => { e += d.toString() })
    p.on('close', () => resolve(e))
    p.on('error', () => resolve(''))
  })
  const m = out.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
  const dur = m ? (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]) : 0
  return { dur, audio: /Stream #.*Audio:/.test(out), video: /Stream #.*Video:/.test(out) }
}

/**
 * Plan de planos: los 3 primeros de 1 s (gancho) y luego `cut` segundos,
 * alternando entre clips y avanzando por cada uno sin repetir trozos mientras se pueda.
 */
export function planCuts(clips, total, cut = 2) {
  const out = []
  const pos = clips.map((c) => Math.min(0.4, Math.max(0, c.dur - 1))) // salta el tembleque del principio
  let t = 0, k = 0, guard = 0
  while (t < total - 0.05 && guard++ < 500) {
    const len = Math.min(out.length < 3 ? 1 : cut, total - t)
    let tries = 0
    while (tries < clips.length && clips[k].dur - pos[k] < Math.min(len, 0.6)) { k = (k + 1) % clips.length; tries++ }
    if (tries === clips.length) { for (let i = 0; i < clips.length; i++) pos[i] = Math.min(0.4, Math.max(0, clips[i].dur - 1)) } // se acabó todo: vuelve a empezar
    const c = clips[k]
    const d = Math.max(0.5, Math.min(len, c.dur - pos[k]))
    out.push({ clip: k, start: pos[k], dur: d })
    pos[k] += d + 0.15
    t += d
    k = (k + 1) % clips.length
  }
  return out
}

/**
 * files: { clips: [ruta], voice?: ruta, music?: ruta, titlePng?: ruta }
 * opts:  { cut?: number, maxSec?: number, keepClipAudio?: boolean }
 * Devuelve la ruta del mp4 final.
 */
export async function renderShort(files, opts = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'short-'))
  try {
    const clips = []
    for (const f of files.clips) { const p = await probe(f); if (p.video && p.dur > 0.3) clips.push({ file: f, ...p }) }
    if (!clips.length) throw new Error('Ningún clip de vídeo se ha podido leer')
    const voice = files.voice ? await probe(files.voice) : null
    const cut = Math.min(5, Math.max(0.8, Number(opts.cut) || 2))
    const sum = clips.reduce((a, c) => a + c.dur, 0)
    const total = Math.min(60, Number(opts.maxSec) || (voice?.dur ? voice.dur + 0.6 : Math.min(sum, 30)))

    // 1) Cada plano, en vertical y con el mismo formato (para poder unirlos sin recodificar)
    const cuts = planCuts(clips, total, cut)
    const list = []
    for (let i = 0; i < cuts.length; i++) {
      const c = cuts[i], src = clips[c.clip]
      const seg = join(dir, `seg${String(i).padStart(3, '0')}.mp4`)
      const vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`
      const args = ['-ss', c.start.toFixed(3), '-t', c.dur.toFixed(3), '-i', src.file]
      if (!src.audio) args.push('-f', 'lavfi', '-t', c.dur.toFixed(3), '-i', 'anullsrc=r=44100:cl=stereo')
      args.push('-map', '0:v:0', '-map', src.audio ? '0:a:0' : '1:a:0', '-vf', vf, '-af', 'aresample=44100,aformat=channel_layouts=stereo',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
        '-t', c.dur.toFixed(3), '-y', seg)
      await run(args)
      list.push(`file '${seg}'`)
    }
    const listFile = join(dir, 'list.txt')
    await writeFile(listFile, list.join('\n'))
    const joined = join(dir, 'joined.mp4')
    await run(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', '-y', joined])

    // 2) Mezcla final: sonido de los clips por debajo, voz encima, música muy baja y título al principio
    const inputs = ['-i', joined]
    const mix = []
    const clipVol = opts.keepClipAudio === false ? 0 : files.voice ? 0.35 : 0.9
    mix.push(`[0:a]volume=${clipVol}[ca]`)
    let n = 1, labels = ['[ca]']
    if (files.voice) { inputs.push('-i', files.voice); mix.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.5,adelay=300|300[va]`); labels.push('[va]'); n++ }
    if (files.music) {
      inputs.push('-stream_loop', '-1', '-i', files.music)
      mix.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${files.voice ? 0.12 : 0.35},afade=t=out:st=${Math.max(0, total - 1.2).toFixed(2)}:d=1.2[ma]`)
      labels.push('[ma]'); n++
    }
    mix.push(`${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.95[a]`)

    // Título: lo dibuja la app en una imagen transparente (720x1280) y aquí se pone encima los 3 primeros segundos
    let v = '[0:v]null[v]'
    if (files.titlePng) {
      inputs.push('-loop', '1', '-t', '3', '-i', files.titlePng)
      v = `[${n}:v]format=rgba,scale=${W}:${H}[tt];[0:v][tt]overlay=0:0:enable='lt(t,3)':eof_action=pass[v]`
      n++
    }
    const out = join(dir, 'short.mp4')
    await run([...inputs, '-filter_complex', [v, ...mix].join(';'), '-map', '[v]', '-map', '[a]',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-c:a', 'aac', '-b:a', '160k',
      '-t', total.toFixed(2), '-movflags', '+faststart', '-y', out])
    const data = await readFile(out)
    return { data, seconds: total, shots: cuts.length, bytes: (await stat(out)).size, cleanup: () => rm(dir, { recursive: true, force: true }) }
  } catch (e) {
    await rm(dir, { recursive: true, force: true })
    throw e
  }
}
