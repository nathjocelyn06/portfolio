/* Content for the portfolio site.
   Six categories, ten projects. Covers are web-sized JPEGs so the grid stays
   light; every project sheet shows the untouched final, at its own dimensions.
   Palette and faces come from the Design Kit: content/palette.json. */

const PALETTE = [
  { hex: '#E098AC', name: 'Peony',   role: 'Feature fill. Blocks, chips and shapes only.', ratio: '2.27:1' },
  { hex: '#441910', name: 'Lacquer', role: 'Accent. Rules, underlines and small emphasis.', ratio: '15.08:1' },
  { hex: '#1E151C', name: 'Ink',     role: 'Text, and the background when a page goes dark.', ratio: '17.81:1' },
  { hex: '#F1D3DF', name: 'Shell',   role: 'Tint. Washes, card backs and hover states.', ratio: '1.39:1' }
];

/* The categories. Paper colours are kept pale so Lacquer text clears
   4.5:1 on every one of them. */
const NOTES = [
  { id: 'imaging', label: 'Image Generation',  paper: '#FDF5EF', tilt: -5,
    icon: { src: 'media/icons/ic-imaging.png', w: 320, h: 303 } },
  { id: 'story',   label: 'Visual Storytelling', paper: '#F3E3D7', tilt: 2.5,
    icon: { src: 'media/icons/ic-story.png', w: 320, h: 308 } },
  { id: 'threed',  label: '3D Animation',      paper: '#FAE8E6', tilt: -3,
    icon: { src: 'media/icons/ic-threed.png', w: 320, h: 266 } },
  { id: 'game',    label: 'Interactive Game',  paper: '#F7E3E6', tilt: 3,
    icon: { src: 'media/icons/ic-game.png', w: 320, h: 243 } },
  { id: 'film',    label: 'Commercial',        paper: '#FACBD2', tilt: 3.5,
    icon: { src: 'media/icons/ic-film.png', w: 320, h: 260 } },
  { id: 'sticker', label: 'Sticker Design',    paper: '#F7EDE4', tilt: -2,
    icon: { src: 'media/icons/ic-sticker.png', w: 320, h: 260 } }
];

/* One gradient per category, so every folder is the same object in a
   different colour. Every stop comes from the five-colour palette:
   warm ivory #FDF5EF, soft baby pink #FACBD2, warm beige #F3E3D7,
   dusty rose #D6A8B0 and deep burgundy #4C0315. The last two pairs are
   mixes of those, because there are six categories and five colours. */
const BUCKET_GRADIENT = {
  'imaging': ['#FACBD2', '#4C0315'],   /* soft baby pink -> deep burgundy */
  'story':   ['#F3E3D7', '#4C0315'],   /* warm beige     -> deep burgundy */
  'threed':  ['#D6A8B0', '#4C0315'],   /* dusty rose     -> deep burgundy */
  'game':    ['#F7DCD9', '#7A2234'],   /* pink + beige   -> burgundy + rose */
  'film':    ['#FDF5EF', '#4C0315'],   /* warm ivory     -> deep burgundy */
  'sticker': ['#E2BDBC', '#6A1526']    /* rose + beige   -> burgundy + rose */
};

/* A project carries `about`, `tools` and `process`, then one way of showing
   the work: `full` (a still), `compare` (before and after) or `video`.
   `frames` is a strip of stills beside it, `clips` a strip of films.
   Every `w`/`h` is the file's own size, so nothing is ever stretched. */
const PROJECTS = [
  /* ---- Image Generation & Editing --------------------------------- */
  {
    id: 'good-dough',
    bucket: 'imaging',
    title: 'Good Dough',
    category: 'Image Generation',
    year: '2026',
    tag: 'Character study',
    blurb: 'A puppy baked entirely out of bread.',
    about:
      'A character study in baked goods: ears of crust, almond eyebrows, a glazed dome of a body, sat on a bakery table.',
    tools: ['ComfyUI'],
    process:
      'A long series of prompts, each round judged against the brief rather than against the last image — which is what kept the crumb from drifting into fur.',
    cover: 'media/gen-01.jpg',
    full: { src: 'media/original/gen-01.png', w: 1024, h: 1024 }
  },
  {
    id: 'angkringan',
    bucket: 'imaging',
    title: 'Angkringan Story',
    category: 'Image Generation',
    year: '2026',
    tag: 'Before / after',
    blurb: 'A street cart at dusk, with the title painted into the canopy.',
    about:
      'An Indonesian angkringan generated as a miniature diorama, then turned into a social post. The title is set into the striped canopy itself rather than laid on top of it.',
    tools: ['ComfyUI', 'Claude Code', 'Python'],
    process:
      'Generated as a diorama, then composed in code: the type is tracked wide and shaped to the sag of the cloth, and the lower third left almost empty for one italic line.',
    cover: 'media/angkringan.jpg',
    compare: {
      before: { src: 'media/original/gen-02.png', w: 1024, h: 1024, label: 'Generated' },
      after:  { src: 'media/original/angkringan.jpg', w: 1024, h: 1024, label: 'Edited' }
    }
  },
  {
    id: 'bazaar',
    bucket: 'imaging',
    title: 'Bazaar Magazine',
    category: 'Image Generation',
    year: '2026',
    tag: 'Before / after',
    blurb: 'A winter portrait rebuilt as a magazine cover.',
    about:
      'A street portrait in falling snow, rebuilt as a fashion cover. The brim of the hat passes in front of the masthead, which is the one move that makes a page read as a cover rather than a poster.',
    tools: ['ComfyUI', 'Claude Code', 'OpenCV'],
    process:
      'Laid out entirely in code. The figure is masked off the plate so the hat crosses the type, and the photograph itself is never retouched.',
    cover: 'media/bazaar.jpg',
    compare: {
      before: { src: 'media/original/gen-03.png', w: 864, h: 1184, label: 'Generated' },
      after:  { src: 'media/original/bazaar.png', w: 2592, h: 3552, label: 'Edited' }
    }
  },

  /* ---- Visual Storytelling ---------------------------------------- */
  {
    id: 'tiles-tales',
    bucket: 'story',
    title: 'Tiles, Tales & Traditions',
    category: 'Visual Storytelling',
    year: '2026',
    tag: 'Short film · 0:15',
    blurb: 'An evening in a Peranakan shophouse, told without a single face.',
    about:
      'Fifteen seconds in six shots — the street by day, the arrival, the fan, the feast, a winning mahjong tile, and the Tan Hwa in bloom. The story is carried by hands, objects and light.',
    tools: ['OpenAI', 'Google Flow', 'Claude', 'FilmCraft'],
    process:
      'Each shot was storyboarded first, then generated as a still and driven into motion one at a time. The storyboard above holds the six plates it was built from.',
    cover: 'media/tiles.jpg',
    video: { src: 'media/original/tiles.mp4', poster: 'media/tiles.jpg', w: 1280, h: 720 },
    framesTitle: 'Storyboard',
    framesNote: 'The six source images, one per shot.',
    frames: [
      { src: 'media/story/sb-01.jpg', w: 900, h: 506, label: 'Peranakan street' },
      { src: 'media/story/sb-02.jpg', w: 900, h: 506, label: 'The banquet' },
      { src: 'media/story/sb-03.jpg', w: 900, h: 506, label: 'Mahjong' },
      { src: 'media/story/sb-04.jpg', w: 900, h: 506, label: 'Painted fan' },
      { src: 'media/story/sb-05.jpg', w: 900, h: 506, label: 'Step in bloom' },
      { src: 'media/story/sb-06.jpg', w: 900, h: 506, label: 'Tan Hwa at night' }
    ]
  },

  /* ---- 3D Animation ------------------------------------------------ */
  {
    id: 'sky',
    bucket: 'game',
    title: 'Jumping Game',
    category: 'Interactive Game',
    year: '2026',
    tag: 'Playable game \u00b7 0:15',
    blurb: 'A third-person platformer across floating islands, built in Godot.',
    about:
      'A playable 3D platformer: floating islands in a stylised sky, jumped between by a character who collects as she goes. The recording is one run through the course.',
    tools: ['Godot', 'Godot MCP', 'Claude Code'],
    process:
      'The world is built almost entirely from primitives and procedural shaders rather than modelled meshes \u2014 the sky, water and island surfaces are each a shader. Godot was driven from Claude Code through its MCP add-on, placing nodes and wiring the collectibles, blocks and finish area as code.',
    cover: 'media/sky.jpg',
    video: { src: 'media/original/sky.mp4', poster: 'media/sky.jpg', w: 1280, h: 720 },
    framesTitle: 'Environment',
    framesNote: 'Three views of the course.',
    frames: [
      { src: 'media/game/sh-01.jpg', w: 1200, h: 675, label: 'The islands' },
      { src: 'media/game/sh-02.jpg', w: 1200, h: 675, label: 'The course' },
      { src: 'media/game/sh-03.jpg', w: 1200, h: 675, label: 'The finish' }
    ]
  },
  {
    id: 'spaceship',
    bucket: 'threed',
    title: 'Spaceship Animation',
    category: '3D Animation',
    year: '2026',
    tag: '3D short · 0:10',
    blurb: 'A ship modelled, lit and flown entirely in Blender.',
    about:
      'A ten-second 3D piece: one spaceship, built and lit from scratch, then put through a camera move that shows the silhouette before the detail.',
    tools: ['Blender', 'Blender MCP', 'Claude Code', 'FilmCraft'],
    process:
      'Blender was driven from Claude Code through its MCP server — modelling, materials and camera as code rather than clicks — then the render was graded and cut in FilmCraft.',
    cover: 'media/spaceship.jpg',
    video: { src: 'media/original/spaceship.mp4', poster: 'media/spaceship.jpg', w: 1280, h: 720 },
    framesTitle: 'Renders',
    framesNote: 'Stills straight out of Blender.',
    frames: [
      { src: 'media/render/rd-03.jpg', w: 1200, h: 676, label: 'Render 01' },
      { src: 'media/render/rd-01.jpg', w: 1200, h: 676, label: 'Render 02' },
      { src: 'media/render/rd-02.jpg', w: 1200, h: 676, label: 'Render 03' }
    ]
  },

  /* ---- Motion Design ----------------------------------------------- */
  {
    id: 'dailybite',
    bucket: 'film',
    title: 'DailyBite',
    category: 'Commercial',
    year: '2026',
    tag: 'Product film · 0:15',
    blurb: 'A food-journal app, introduced in fifteen seconds.',
    about:
      'A motion piece for DailyBite, an app that tracks what is in the fridge, what gets cooked and what it costs. The film moves through the product one screen at a time.',
    tools: ['EffectCraft', 'EffectCraft MCP', 'Claude Code', 'Blender'],
    process:
      'The screens were designed first, then composited and animated in EffectCraft, driven from Claude Code over its MCP server so every keyframe is written rather than dragged.',
    cover: 'media/dailybite.jpg',
    video: { src: 'media/original/dailybite.mp4', poster: 'media/dailybite.jpg', w: 1280, h: 720 },
    framesTitle: 'Mockups',
    framesNote: 'The screens the film is built on.',
    frames: [
      { src: 'media/mockup/mk-01.jpg', w: 660, h: 1400, label: 'Home' },
      { src: 'media/mockup/mk-02.jpg', w: 660, h: 1400, label: 'Fridge' },
      { src: 'media/mockup/mk-03.jpg', w: 660, h: 1400, label: 'Recipes' },
      { src: 'media/mockup/mk-05.jpg', w: 660, h: 1400, label: 'Progress' }
    ]
  },
  {
    id: 'endless-summer',
    bucket: 'imaging',
    title: 'Endless Summer',
    category: 'Image Generation',
    year: '2026',
    tag: 'Seamless loop · 0:05',
    blurb: 'Five seconds that never end.',
    about:
      'A dog out surfing with an octopus and a seahorse, built as a loop: the last frame meets the first, so it can run forever without a visible seam.',
    tools: ['ComfyUI', 'Claude Code', 'OpenCV'],
    process:
      'The octopus and the seahorse were salvaged from two unusably blurry generations as transparent cut-outs, composited into one scene, then animated — so the frame is assembled rather than generated.',
    cover: 'media/surfdog.jpg',
    video: { src: 'media/surfdog.mp4', poster: 'media/surfdog.jpg', w: 1024, h: 1024 }
  },

  /* ---- Sticker Design ---------------------------------------------- */
  {
    id: 'sweet-cuts',
    bucket: 'sticker',
    title: 'Sweet Cuts',
    category: 'Sticker Design',
    year: '2026',
    tag: 'Die-cut sheet',
    blurb: 'Six desserts, one white ring, one printable sheet.',
    about:
      'A printable sheet of illustrated desserts, each one ringed in white so a cutting machine knows where the blade goes.',
    tools: ['ComfyUI', 'Claude Code', 'OpenCV'],
    process:
      'A short script finds every silhouette and grows an even ring around it. Not one original pixel is touched, so the sheet prints exactly as it was drawn.',
    cover: 'media/stickers.jpg',
    full: { src: 'media/original/stickers.png', w: 2048, h: 2048 }
  },

  /* ---- Commercial --------------------------------------------------- */
  {
    id: 'namnam',
    bucket: 'film',
    title: 'NamNam Cookies',
    category: 'Commercial',
    year: '2026',
    tag: 'Commercial video · 0:25',
    blurb: 'Twenty-five seconds, no voiceover, one cookie.',
    about:
      'A commercial that runs in kitchen order — sift, mix, shape, bake, snap — so it plays without a word, and lands on the logo card only once the craving has arrived.',
    tools: ['ComfyUI', 'FilmCraft', 'FilmCraft MCP'],
    process:
      'Four shots generated from a single cookie still, then cut in FilmCraft from Claude Code over its MCP server. Hard cuts on the action, macro framing throughout.',
    cover: 'media/cookie-commercial.jpg',
    video: { src: 'media/original/cookie-commercial.mp4', poster: 'media/cookie-commercial.jpg', w: 1280, h: 720 },
    clipsTitle: 'Shots',
    clipsNote: 'The four generated shots, before the cut.',
    clips: [
      { src: 'media/clips/clip-01.mp4', poster: 'media/clips/clip-01.jpg', label: 'The cookie', w: 864, h: 480 },
      { src: 'media/clips/clip-02.mp4', poster: 'media/clips/clip-02.jpg', label: 'Ingredients', w: 864, h: 480 },
      { src: 'media/clips/clip-03.mp4', poster: 'media/clips/clip-03.jpg', label: 'Baking', w: 864, h: 480 },
      { src: 'media/clips/clip-04.mp4', poster: 'media/clips/clip-04.jpg', label: 'Serving', w: 864, h: 480 }
    ]
  }
];

/* The tools she works in. Real marks where one exists: the three brand glyphs
   are the official ones, and FilmCraft and EffectCraft use the icons shipped
   with the apps themselves. See
   media/tools/README.txt for where each came from. A glyph path is relative
   to css/, because the url() lands in a custom property the stylesheet reads. */
const TOOLS = [
  { name: 'Claude Code',          glyph: '../media/tools/claude.svg',   color: '#D97757' },
  { name: 'Adobe Creative Cloud', glyph: '../media/tools/adobe-cc.svg', color: '#DA1F26' },
  { name: 'FilmCraft',            icon:  'media/tools/filmcraft.png' },
  { name: 'EffectCraft',          icon:  'media/tools/effectcraft.png' },
  { name: 'Blender',              glyph: '../media/tools/blender.svg',  color: '#E87D0D' }
];

/* Plain globals, not ES modules, so index.html opens straight from disk. */
window.KIT = { PALETTE, PROJECTS, NOTES, BUCKET_GRADIENT, TOOLS };
