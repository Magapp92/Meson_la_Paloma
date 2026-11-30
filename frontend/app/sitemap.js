
import { ROUTES } from '@const/routes.js'
import { SITE_URL } from '@const/site.js'

/* El sitemap: la lista de páginas de la web para Google. Next lo sirve en /sitemap.xml.
Van todas las páginas de ROUTES; Mi reserva no está en ROUTES (es privada y solo se llega desde el correo).
priority dice a Google cuáles son más importantes: la portada y reservar, las que más; las legales, las que menos */
const sitemap = () => [
    { url: `${ SITE_URL }${ ROUTES.HOME }`, priority: 1 },
    { url: `${ SITE_URL }${ ROUTES.BOOKING }`, priority: 0.9 },
    { url: `${ SITE_URL }${ ROUTES.FOOD_MENU }`, priority: 0.8 },
    { url: `${ SITE_URL }${ ROUTES.EVENTS }`, priority: 0.7 },
    { url: `${ SITE_URL }${ ROUTES.EXPERIENCES }`, priority: 0.7 },
    { url: `${ SITE_URL }${ ROUTES.ABOUT }`, priority: 0.6 },
    { url: `${ SITE_URL }${ ROUTES.LEGAL_NOTICE }`, priority: 0.2 },
    { url: `${ SITE_URL }${ ROUTES.PRIVACY }`, priority: 0.2 },
    { url: `${ SITE_URL }${ ROUTES.COOKIES }`, priority: 0.2 }
]

export default sitemap
