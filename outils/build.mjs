// Assemble tout dans jeu.html : un seul fichier, sans serveur ni connexion.
import fs from 'node:fs'
import { build } from 'esbuild'
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'esm', target: 'es2022', loader: { '.jpg': 'dataurl', '.gz': 'binary', '.json': 'json' }, legalComments: 'none' })
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), css = fs.readFileSync('src/style.css', 'utf8')
const droits = '<!--\n' + fs.readFileSync('LICENSE', 'utf8') + '\n' + fs.readFileSync('LICENCES-TIERCES.txt', 'utf8') + '-->\n' // les droits voyagent avec le fichier
const html = fs.readFileSync('src/index.html', 'utf8').replace('<html', () => droits + '<html').replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => js)
fs.writeFileSync('jeu.html', html); console.log(`jeu.html : ${(html.length / 1048576).toFixed(1)} Mo`)
