
import { SITE_URL } from '@const/site.js'

/* El robots: las instrucciones para los buscadores. Next lo sirve en /robots.txt.
Dejamos entrar a todos en toda la web y les decimos dónde está el sitemap.
Mi reserva no se bloquea aquí a propósito: ya lleva noindex en su metadata, y si la bloqueáramos
Google no podría entrar a leer ese noindex */
const robots = () => ({
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${ SITE_URL }/sitemap.xml`
})

export default robots
