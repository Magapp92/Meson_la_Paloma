
import { BookingBand } from '@components/booking-band/booking-band.jsx'
import { Button } from '@components/button/button.jsx'
import { CONTACT, DAILY_MENU, TIME_ZONE } from '@const/business.js'
import './events.css'

/* Tipos de celebración que se pueden organizar en el mesón, con un texto corto cada uno.
Los de temporada llevan months: los meses en los que se muestran (1 enero … 12 diciembre).
Los que no lo llevan se muestran todo el año */
const EVENT_TYPES = Object.freeze([
    { title: 'Cumpleaños', text: 'Celebra tu día con la familia y los amigos, alrededor de una buena mesa.' },
    { title: 'Comidas de empresa', text: 'Comidas y cenas con tu equipo, ven a celebrarlo con nosotros.' },
    { title: 'Grupos y reuniones', text: 'Quedadas de amigos, peñas o mesas de más de 6 personas.' },
    { title: 'Comidas y cenas de Navidad', text: 'Las fechas más especiales del año, con los tuyos. Reserva con tiempo.', months: [ 11, 12 ] }
])

/* Encargos para recoger, con cuándo hay que pedirlos. Sin precios: se consultan por teléfono o WhatsApp (lo decidió la dueña) */
const ORDERS = Object.freeze([
    { title: 'Pollos asados', text: 'Resérvalos antes de las 18:00 del día anterior. Pedido mínimo de 5 pollos.' },
    { title: 'Paella', text: 'Resérvala antes de las 18:00 del día anterior.' },
    { title: 'Costillas BBQ', text: 'Resérvalas antes de las 18:00 del día anterior.' },
    { title: 'Tortilla entera', text: 'De patatas o rellena. Resérvala el día anterior o, como tarde, hasta las 11:00 del mismo día.' }
])

/* Mes actual en Madrid (1 enero … 12 diciembre), aunque el servidor esté en otra zona horaria:
pasamos la fecha a texto con la hora de Madrid y la volvemos a leer como fecha.
getMonth cuenta los meses desde 0, por eso sumamos 1 */
const getMadridMonth = () => {
    const madridNow = new Date( new Date().toLocaleString('en-US', { timeZone: TIME_ZONE }) )

    return madridNow.getMonth() + 1
}

/* Página de menús y eventos: los tipos de celebración, el menú del día, los encargos y cómo pedir presupuesto.
Los menús cerrados con precio se añadirán cuando el mesón los tenga */
export const Events = () => {

    /* Solo los tipos de todo el año y los de temporada cuyo mes es el actual */
    const month = getMadridMonth()
    const visibleEventTypes = EVENT_TYPES.filter( eventType => !eventType.months || eventType.months.includes( month ) )

    return (
        <main>
            {/* En el hero de menús y eventos agrupamos el título a dos tonos y una entradilla */}
            <section className="Container EventsPage-hero">
                <h1 className="EventsPage-title">
                    {/* El espacio separa las dos partes para los lectores de pantalla */}
                    Menús{' '}
                    <span className="EventsPage-titleAccent">y eventos</span>
                </h1>
                <p className="EventsPage-intro">¿Tienes algo que celebrar? Cuéntanos qué necesitas y lo organizamos contigo.</p>
            </section>
            {/* En los tipos de celebración agrupamos una tarjeta por cada uno de los que tocan este mes */}
            <section className="Container EventTypes">
                <ul className="EventTypes-list">
                    { visibleEventTypes.map( eventType =>
                        <li key={eventType.title} className="EventTypes-item">
                            <h2 className="EventTypes-title">{eventType.title}</h2>
                            <p className="EventTypes-text">{eventType.text}</p>
                        </li>
                    )}
                </ul>
            </section>
            {/* En el menú del día agrupamos el título, cuándo se sirve y una tarjeta con el precio de cada uno.
            El id permite enlazar aquí desde la portada */}
            <section id="menu-del-dia" className="Container DailyMenu">
                <h2 className="DailyMenu-title">Menú del día</h2>
                <p className="DailyMenu-text">{DAILY_MENU.days}, hasta las {DAILY_MENU.until}. Cada día un menú diferente.</p>
                <ul className="DailyMenu-list">
                    { DAILY_MENU.options.map( option =>
                        <li key={option.name} className="DailyMenu-item">
                            <h3 className="DailyMenu-name">{option.name}</h3>
                            <p className="DailyMenu-price">{option.price} €</p>
                        </li>
                    )}
                </ul>
            </section>
            {/* En los encargos agrupamos el título, una tarjeta por cada uno y los botones para pedirlos.
            El id permite enlazar aquí desde la carta */}
            <section id="encargos" className="Container Orders">
                <h2 className="Orders-title">Encargos</h2>
                <p className="Orders-text">Para recoger en el mesón cualquier día, a excepción de los lunes, que estamos cerrados. Consulta precios por teléfono o WhatsApp.</p>
                <ul className="Orders-list">
                    { ORDERS.map( order =>
                        <li key={order.title} className="Orders-item">
                            <h3 className="Orders-itemTitle">{order.title}</h3>
                            <p className="Orders-itemText">{order.text}</p>
                        </li>
                    )}
                </ul>
                <div className="Orders-actions">
                    <Button href={CONTACT.whatsappHref} target="_blank" rel="noopener noreferrer" title="Escribir al mesón por WhatsApp">WhatsApp</Button>
                    <Button href={CONTACT.phoneHref} variant="ghost" title="Llamar al mesón">Llamar al {CONTACT.phone}</Button>
                </div>
            </section>
            {/* En el presupuesto agrupamos la invitación a contactar y los botones para llamar, escribir por WhatsApp o por correo */}
            <section className="Container Quote">
                <div className="Quote-box">
                    <h2 className="Quote-title">Pide tu presupuesto</h2>
                    <p className="Quote-text">Dinos la fecha, cuántos seréis y qué te apetece, y te preparamos una propuesta. Las reservas de grupo se hacen por teléfono.</p>
                    <div className="Quote-actions">
                        <Button href={CONTACT.phoneHref} title="Llamar al mesón">Llamar al {CONTACT.phone}</Button>
                        <Button href={CONTACT.whatsappHref} variant="ghost" target="_blank" rel="noopener noreferrer" title="Escribir al mesón por WhatsApp">WhatsApp</Button>
                        <Button href={`mailto:${ CONTACT.email }`} variant="ghost" title="Escribir un correo al mesón">Escribir un correo</Button>
                    </div>
                </div>
            </section>
            <BookingBand />
        </main>
    )
}
