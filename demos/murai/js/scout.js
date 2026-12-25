// The scout: finds out about a skill that is not on the tree yet.
// 1. Looks it up on Wikipedia (free, no key; only the words typed in the scout box are sent).
// 2. Ten tasks come from the small AI inside Chrome if this computer has it, from the player's own AI chat, or from the plain list.
import { cleanStep, ROUND } from './state.js'

const API = 'https://en.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&'
const ask = async (params, signal) => {
  const r = await fetch(API + new URLSearchParams(params), { signal }); if (!r.ok) throw new Error('wiki ' + r.status)
  return r.json()
}
// People, places, firms and works of art are not skills.
const NOT = /\b(born|company|corporation|brand|politician|actor|actress|singer|musician|footballer|author|writer|film|movie|album|song|band|novel|book|magazine|journal|newspaper|series|episode|village|town|city|district|county|municipality|river|species|genus|list of|disambiguation|topics referred|university|college|museum|person|businessman|entrepreneur|character|award|website|organi[sz]ation)\b/i
const tidy = t => String(t || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()

export async function lookUp(term, signal) {
  const q = String(term).trim().slice(0, 80); if (!q) return null
  const a = await ask({ action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 5, gsrnamespace: 0, prop: 'extracts|description|info|pageprops', ppprop: 'disambiguation', exintro: 1, explaintext: 1, exsentences: 2, exlimit: 5, inprop: 'url', redirects: 1 }, signal)
  const pages = (a.query?.pages || []).filter(p => p.extract && p.pageprops?.disambiguation === undefined).sort((x, y) => x.index - y.index)
  const low = q.toLowerCase(), page = pages.find(p => p.title.toLowerCase() === low) || pages.find(p => !NOT.test(p.description || '')) || pages[0]
  if (!page) return { term: q, found: false, near: [] }
  let near = []
  try {
    const b = await ask({ action: 'query', generator: 'search', gsrsearch: 'morelike:' + page.title, gsrlimit: 20, gsrnamespace: 0, prop: 'description', redirects: 1 }, signal)
    near = (b.query?.pages || []).sort((x, y) => x.index - y.index).filter(p => p.description && !NOT.test(p.description) && !/^(list|outline|history|glossary|index) of/i.test(p.title) && p.title !== page.title && p.title.length < 40).map(p => tidy(p.title))
    near = [...new Set(near)].slice(0, 6)
  } catch (e) { if (e.name === 'AbortError') throw e }
  return { term: q, found: true, title: page.title, what: tidy(page.extract).slice(0, 400), url: /^https:\/\//.test(page.fullurl) ? page.fullurl : 'https://en.wikipedia.org/wiki/' + encodeURIComponent(page.title), near }
}

// ---- writing the ten tasks ----
const RULES = `Write exactly ${ROUND} small tasks for someone learning this skill alone, at home, starting from zero. Rules: each task is finished in one sitting of 10 to 30 minutes, starts with a verb, and leaves something real behind (a file, a page, a photo, a recording). The first is so easy there is no reason to wait. They build on each other. Task 8 shows the work to a person, task 9 improves it with what they said, task 10 uses it in real life or offers it to someone. No task may be "watch a course". Plain words, no hype. If the skill can hurt somebody or needs a licence, keep every task safe and say when a trained person is needed.`
export const promptFor = (name, what, { round = 0, notes = [] } = {}) => `I want to learn: ${name}.${what ? `\nWhat it is: ${what}` : ''}${round ? `\nI have finished ${round * ROUND} small tasks already. Make these ten harder and build on what I did:\n${notes.slice(-ROUND).map(x => '- ' + x).join('\n')}` : ''}\n\n${round ? RULES.replace('starting from zero', 'who has the basics') : RULES}\n\nAnswer with JSON in this shape:\n[{"q":"the task, under 64 characters","h":"how to do it, under 230 characters","m":20,"p":"a short question about what I made"}]\nm is minutes. After the JSON, add one last line that starts with "Who pays:" and says in one honest sentence who pays people for this skill, or that hardly anyone does.`

/** Takes whatever came back from a chat: JSON, JSON inside other text, or a numbered list. */
export function readTasks(text) {
  const src = String(text || '').slice(0, 30000); let list = null
  const a = src.search(/\[\s*\{/), b = src.slice(a).match(/^[\s\S]*\}\s*,?\s*\]/)
  if (a >= 0 && b) for (const t of [b[0], b[0].replace(/[\u201c\u201d]/g, '"'), b[0].replace(/,\s*\]$/, ']')]) { try { list = JSON.parse(t); break } catch { /* try the next reading */ } }
  if (!Array.isArray(list)) {
    list = src.split(/\n+/).map(l => l.match(/^\s*(?:#{1,5}\s*)?(?:\*\*)?(?:task|day|step|twig)?\s*(\d{1,2})\s*[.):-]\s*(?:\*\*)?(.+)$/i)).filter(Boolean).map(m => {
      const line = m[2].replace(/\*\*/g, '').trim(), cut = line.search(/[:.]\s/), mins = line.match(/(\d{1,2})\s*min/i)
      return cut > 8 && cut < 100 ? { q: line.slice(0, cut), h: line.slice(cut + 1).trim(), m: mins ? +mins[1] : 20 } : { q: line, h: '', m: mins ? +mins[1] : 20 }
    })
  }
  const steps = list.map(cleanStep).filter(Boolean).slice(0, ROUND)
  return steps.length === ROUND ? steps : null
}
export const readPays = text => (String(text || '').match(/who pays\W{0,4}\s*([^\n]{8,300})/i)?.[1] || '').replace(/\*\*/g, '').trim().slice(0, 240)

// Chrome 148 and later can run a small AI on the computer itself. Free, private, and not on every machine.
const LANG = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }
const SHAPE = { type: 'array', minItems: ROUND, maxItems: ROUND, items: { type: 'object', required: ['q', 'h', 'm', 'p'], additionalProperties: false, properties: { q: { type: 'string', maxLength: 90 }, h: { type: 'string', maxLength: 260 }, m: { type: 'integer', minimum: 5, maximum: 30 }, p: { type: 'string', maxLength: 70 } } } }
export async function localAI() {
  try { return 'LanguageModel' in globalThis ? await globalThis.LanguageModel.availability(LANG) : 'unavailable' } catch { return 'unavailable' }
}
export async function writeHere(prompt, { signal, onLoad } = {}) {
  const session = await globalThis.LanguageModel.create({ ...LANG, signal, initialPrompts: [{ role: 'system', content: 'You plan practice for beginners. You answer with JSON only.' }], monitor: m => m.addEventListener('downloadprogress', e => onLoad?.(e.loaded)) })
  try { return readTasks(await session.prompt(prompt, { responseConstraint: SHAPE, signal })) } finally { session.destroy?.() }
}
