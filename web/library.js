// The starter tapes use timed excerpts from the local episode library.
export const examples = [
  {
    question: 'Call her?',
    hit: { episode: 'S02E08', line: 59, clip_start: 346.29, clip_end: 353.05, passage: true },
  },
  { question: 'Am I late?', hit: { episode: 'S09E03', line: 126, clip_start: 491.13, clip_end: 499.63 } },
  { question: 'Can I say no?', hit: { episode: 'S07E06', line: 225, clip_start: 744.73, clip_end: 747.03 } },
]
const key = 'oracle.tapes.v1'
export function read() {
  try {
    const list = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(list)) return list.filter((t) => typeof t?.question === 'string' && t.hit?.episode)
  } catch {}
  return examples
}

export function save(list) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

async function post(path, body, signal) {
  const response = await fetch(path, { method: 'POST', body: JSON.stringify(body), signal })
  if (!response.ok) throw Error('Oracle unavailable')
  let result
  for (const line of (await response.text()).trim().split('\n')) {
    const msg = JSON.parse(line)
    if (msg.error) throw Error(msg.error)
    if (!('log' in msg)) result = msg
  }
  if (!result) throw Error('No response')
  return result
}

export async function loadClip(record, signal) {
  if (!record.hit) {
    const { hits, picks } = await post('/ask', { question: record.question }, signal)
    const hit = hits[picks[0]]
    if (!hit) throw Error('No matching clip')
    const { episode, line, clip_start, clip_end, passage } = hit
    record.hit = { episode, line, clip_start, clip_end, passage: !!passage }
  }
  if (!record.url) {
    const { url, captions } = await post('/clip', record.hit, signal)
    record.url = url
    record.captions = captions
  } else if (!record.captions?.length) {
    // Older tapes can use the cached video without cutting it again.
    try {
      record.captions = (await post('/captions', record.hit, signal)).captions
    } catch {
      signal.throwIfAborted()
    }
  }
  if (!/^\/data\/clips\/[\w.-]+\.mp4(\?t=\d+)?$/.test(record.url)) throw Error('Invalid clip')
  return record.url
}
