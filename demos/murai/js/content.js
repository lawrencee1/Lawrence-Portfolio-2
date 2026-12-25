// Words and lists that belong to the owner: what gets suggested, and the notes with their sources.

/** The four limbs shown first, next to the trunk. */
export const NEAR = ['video', 'web', 'ai', 'selling']

/** id, button text, suggestions in order, one line above the three */
export const GOALS = [
  ['work', 'More paid work, soon', ['finding-clients', 'video-ads', 'motion-graphics', 'product-demo-videos', 'ai-video-directing', 'ugc-style-ads', 'offers-and-pricing', 'checking-ai-work', 'ai-automation', 'ai-search-visibility', 'shopify-stores'], 'Close to video and web work. Open one to see what we found about demand.'],
  ['pay', 'Better paid work', ['offers-and-pricing', 'ai-automation', 'product-demo-videos', 'negotiation', 'sales-calls', 'monthly-retainers', 'case-studies', 'choosing-a-niche', 'client-care'], 'Skills for pricing, selling and keeping good clients. We found no study that promises higher pay.'],
  ['self', 'A steadier me', ['finishing-things', 'discipline', 'deep-focus', 'critical-thinking', 'english', 'learning-how-to-learn', 'clear-speaking', 'planning-your-week', 'taking-feedback'], 'Soft skills. They make every other skill easier to keep.'],
  ['fun', 'Something just for fun', ['bread-baking', 'sketching', 'card-magic', 'storytelling', 'juggling', 'improv', 'container-gardening', 'swimming', 'phone-photography'], 'No client needed. Play counts.'],
]
/** One short reason under a suggestion, so three can be compared while they are closed. */
export const REASONS = {
  'finding-clients': 'Every other skill needs it, and it got harder this year', 'video-ads': 'Spending on video ads is still growing', 'motion-graphics': 'Hiring sped up in July 2026',
  'product-demo-videos': 'The fastest growing type of marketing video', 'ai-video-directing': 'Top AI search on Upwork this autumn, but pay fell', 'ugc-style-ads': 'Searches for AI made ones more than tripled',
  'offers-and-pricing': 'Free to learn, useful from the next quote', 'checking-ai-work': 'More jobs for fixing what AI got wrong', 'ai-automation': 'In demand, and new ground for most editors', 'ai-search-visibility': 'New contracts are growing', 'shopify-stores': 'Searches rose fast in early 2026',
  negotiation: 'One calm sentence can pay for a month of practice', 'sales-calls': 'On the 2026 list of growing US skills', 'monthly-retainers': 'Steady work from people who know you', 'case-studies': 'Uses work you have already done', 'choosing-a-niche': 'Makes it easier for people to remember you', 'client-care': 'Most invoices go to repeat clients',
}
/** Everyday words and tool names people type, and the leaves they mean. */
export const ALIASES = {
  'adobe premiere': 'premiere-pro', 'final cut': 'premiere-pro short-form-editing', 'cap cut': 'capcut', vfx: 'compositing', reels: 'short-form-editing', tiktok: 'short-form-editing', shorts: 'short-form-editing', ugc: 'ugc-style-ads',
  midjourney: 'ai-image-making briefing-ai', runway: 'ai-video-directing', veo: 'ai-video-directing', kling: 'ai-video-directing', sora: 'ai-video-directing', prompt: 'briefing-ai', prompting: 'briefing-ai', 'prompt engineering': 'briefing-ai', chatgpt: 'briefing-ai', claude: 'briefing-ai ai-assisted-coding', cursor: 'ai-assisted-coding', 'vibe coding': 'ai-assisted-coding', n8n: 'ai-automation', zapier: 'ai-automation', make: 'ai-automation', 'ai slop': 'checking-ai-work',
  'three js': '3d-on-the-web', threejs: '3d-on-the-web', webflow: 'framer-webflow-sites', framer: 'framer-webflow-sites', wordpress: 'wordpress-sites', seo: 'search-optimisation ai-search-visibility', geo: 'ai-search-visibility', google: 'search-optimisation', thumbnail: 'thumbnail-design', thumbnails: 'thumbnail-design',
  outreach: 'finding-clients', 'cold email': 'finding-clients', leads: 'finding-clients', upwork: 'finding-clients', fiverr: 'finding-clients', freelancing: 'finding-clients offers-and-pricing client-care', freelance: 'finding-clients offers-and-pricing client-care', sales: 'sales-calls', pricing: 'offers-and-pricing', portfolio: 'case-studies', networking: 'finding-clients',
  excel: 'spreadsheets', 'google sheets': 'spreadsheets', 'time management': 'planning-your-week deep-focus', 'self discipline': 'discipline', procrastination: 'discipline finishing-things', focus: 'deep-focus', concentration: 'deep-focus', productivity: 'planning-your-week', confidence: 'clear-speaking', 'public speaking': 'clear-speaking', presentation: 'clear-speaking', voiceover: 'voice-over', 'voice over': 'voice-over', barber: 'hairdressing', 'make up': 'makeup', driving: 'car-driving', mandarin: 'mandarin', bahasa: 'indonesian', bread: 'bread-baking', drawing: 'sketching', nurse: 'nursing', vet: 'veterinary-care',
}
/** id, button text, the soft skill that is offered alongside later */
export const STOPS = [
  ['shiny', 'A newer, shinier idea', 'finishing-things'],
  ['start', 'I plan it and never start', 'discipline'],
  ['focus', 'I start and get pulled away', 'deep-focus'],
  ['show', 'I make things and show nobody', 'taking-feedback'],
]

export const FACTS = {
  magpie: ['This one does. Real ones may not. In 64 tests in Exeter, wild magpies touched a shiny object twice, and dropped it both times. It was a small study, but the bird has a point.', 'Shephard, Lea and Hempel de Ibarra, Animal Cognition, 2014', 'https://doi.org/10.1007/s10071-014-0794-4'],
  notes: [
    ['This is a game. It does not treat anything. If trouble with attention is making life hard, a doctor can help.'],
    ['Your nest is saved in this browser only. Nothing is sent anywhere, with one exception: words you give the scout go to Wikipedia. Links open other sites.'],
    ['The tin has no date on it for a reason. In four experiments, telling yourself you can have something “some other time” made people want it less.', 'Mead and Patrick, Journal of Personality and Social Psychology, 2016', 'https://doi.org/10.1037/a0039946'],
    ['There is no streak to lose. In seven studies, people who saw a broken streak did less afterwards.', 'Silverman and Barasch, Journal of Consumer Research, 2023', 'https://doi.org/10.1093/jcr/ucac029'],
    ['The “when” line is there because plans like “when I make coffee, I open my editor” helped people do what they meant to do, across 94 tests.', 'Gollwitzer and Sheeran, Advances in Experimental Social Psychology, 2006', 'https://doi.org/10.1016/S0065-2601(06)38002-1'],
    ['Nobody has tested this game. The studies were read as summaries found through search in December 2026, so treat them as good hints.'],
    ['How many skills are there? It depends how you slice them. Europe’s official list has 13,939 skills and areas of knowledge. This tree is shorter so that you can see it.', 'European Commission, ESCO v1.2.1', 'https://esco.ec.europa.eu/en/classification/skill_main'],
  ],
}
