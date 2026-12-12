import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, cpSync } from 'node:fs'

const { outputFiles } = await build({
  entryPoints: ['src/main.js'],
  format: 'iife',
  bundle: true,
  write: false,
  legalComments: 'inline',
  minify: true,
  target: 'es2022',
  define: {
    'import.meta.env.BASE_URL': '"./"',
    'import.meta.env.DEV': 'false',
    'import.meta.env.PROD': 'true'
  }
})
const baked = gzipSync(readFileSync('public/daylight.bin'), { level: 8 })
writeFileSync('dist/daylight.bin.gz', baked)
cpSync('public/maps', 'dist/maps', { recursive: true })
cpSync('public/NOTICE.txt', 'dist/NOTICE.txt')
const data = baked.toString('base64')
const maps = Object.fromEntries(
  ['stone', 'city', 'surfaces'].map((name) => [
    name,
    'data:image/png;base64,' + readFileSync('public/maps/' + name + '.png').toString('base64')
  ])
)
const script =
  'window.officeMaps=' +
  JSON.stringify(maps) +
  ';' +
  outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const page = readFileSync('index.html', 'utf8')
  .replace('</head>', () => '<!--\n' + readFileSync('public/NOTICE.txt', 'utf8') + '\n-->\n</head>')
  .replace(
    '<link rel="stylesheet" href="/src/style.css">',
    () => '<style>' + readFileSync('src/style.css', 'utf8') + '</style>'
  )
  .replace(
    '<script type="module" src="/src/main.js"></script>',
    () =>
      '<script type="application/octet-stream" id="irradiance">' +
      data +
      '</script>\n<script>' +
      script +
      '</script>'
  )
writeFileSync('Office.html', page)
console.log('Offline copy ready, ' + (page.length / 1048576).toFixed(1) + ' MiB')
