
import { CONTACT, SOCIAL_LINKS, OPENING_HOURS } from '@const/business.js'
import { ROUTES } from '@const/routes.js'
import { SITE_URL } from '@const/site.js'

/* Los días de la semana en inglés, como los pide schema.org, en el mismo orden que OPENING_HOURS (0 es domingo) */
const SCHEMA_DAYS = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])

/* Los datos del mesón para Google, con el vocabulario de schema.org (tipo Restaurant).
No se ven en la página: Google los lee para mostrar la ficha del restaurante en los resultados
(dirección, teléfono, horario, carta y reservas). Salen de los mismos datos que el resto de la web */
const RESTAURANT = Object.freeze({
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: 'Mesón La Paloma',
    url: SITE_URL,
    image: `${ SITE_URL }/opengraph-image.jpg`,
    telephone: CONTACT.phoneHref.replace( 'tel:', '' ),
    address: {
        '@type': 'PostalAddress',
        streetAddress: 'Calle de Artajona, 9',
        postalCode: '28039',
        addressLocality: 'Madrid',
        addressCountry: 'ES'
    },
    servesCuisine: [ 'Americana', 'Mediterránea' ],
    menu: `${ SITE_URL }${ ROUTES.FOOD_MENU }`,
    acceptsReservations: `${ SITE_URL }${ ROUTES.BOOKING }`,
    /* Un horario por cada día abierto. Si cierra pasada la medianoche (01:00), closes es menor que opens
    y Google entiende que cierra al día siguiente */
    openingHoursSpecification: OPENING_HOURS.flatMap( ( hours, day ) => hours
        ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DAYS[ day ], opens: hours.open, closes: hours.close }]
        : []
    ),
    sameAs: SOCIAL_LINKS.map( social => social.href )
})

/* Escribe los datos en un <script type="application/ld+json">. Cambiamos "<" por su código Unicode (una barra invertida y u003c)
para que ningún texto pueda cerrar la etiqueta script antes de tiempo */
export const RestaurantData = () => {

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify( RESTAURANT ).replace( /</g, '\\u003c' ) }}
        />
    )
}
