
/* Límite de peticiones por IP, con express-rate-limit. Sin él, alguien podría lanzar miles de reservas
o de cambios seguidos: llenar el comedor de reservas falsas o mandar un montón de correos.
Cada limitador cuenta las peticiones de cada IP en una ventana de tiempo (windowMs) y, al pasar de limit,
responde 429 (Too Many Requests) con el formato de siempre: { message, data: null }.
Las cuentas se guardan en la memoria del proceso: si la API se reinicia, empiezan de cero.

Publicada detrás de un proxy (Render, Railway…), todas las peticiones llegarían desde la IP del proxy y el límite
sería para todos los clientes a la vez: para eso está TRUST_PROXY en el .env (lo aplica app.js) */
const crypto = require( 'node:crypto' )
const { rateLimit } = require( 'express-rate-limit' )

const HOUR_MS = 60 * 60 * 1000
const MINUTE_MS = 60 * 1000

/* ¿Viene la petición del servidor de la web (Next)? La carta, los días libres y "Mi reserva" los pide el servidor
de Next, no el navegador: todas esas peticiones llegan desde su única IP y compartirían el límite de lecturas.
Next manda la clave secreta INTERNAL_API_KEY (la misma en los dos .env) en la cabecera X-Internal-Key.
Si la API no tiene clave configurada, ninguna petición cuenta como interna.
timingSafeEqual compara sin dar pistas por el tiempo que tarda; antes miramos que midan lo mismo, porque si no falla */
const isInternalRequest = req => {
    const key = process.env.INTERNAL_API_KEY
    const sent = req.get( 'x-internal-key' )
    if ( !key || !sent ) return false

    const expected = Buffer.from( key )
    const received = Buffer.from( sent )

    return expected.length === received.length && crypto.timingSafeEqual( expected, received )
}

/* Las opciones comunes a los tres limitadores.
- standardHeaders 'draft-8': manda las cabeceras RateLimit y RateLimit-Policy del estándar, para que el cliente sepa cuántas le quedan.
- legacyHeaders false: sin las cabeceras antiguas X-RateLimit-*.
- message: el cuerpo de la respuesta 429, con nuestro formato.
- skip (opcional): las peticiones a las que no se aplica el límite */
const createLimiter = ({ windowMs, limit, message, skip }) => rateLimit({
    windowMs,
    limit,
    statusCode: 429,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message, data: null },
    skip
})

/* Crear reserva (POST /reservations): 10 por hora por IP. Una familia no hace más; un robot, sí */
const createReservationLimiter = createLimiter({
    windowMs: HOUR_MS,
    limit: 10,
    message: 'Has hecho demasiadas reservas seguidas. Inténtalo más tarde o llámanos'
})

/* Modificar y cancelar (PATCH /reservations/:token y /cancel): 20 por hora por IP, contadas juntas.
Cada cambio manda un correo, así que también protege al cliente de recibir correos en bucle */
const changeReservationLimiter = createLimiter({
    windowMs: HOUR_MS,
    limit: 20,
    message: 'Demasiados cambios seguidos. Inténtalo más tarde o llámanos'
})

/* El resto de la API, las lecturas (carta, días, horas libres, "Mi reserva"): 120 por minuto por IP.
Es generoso para quien usa la web, pero frena a quien intente probar códigos de reserva a lo bruto.
Las del servidor de la web (con la clave interna) no cuentan: si no, todos los visitantes compartirían el límite */
const readLimiter = createLimiter({
    windowMs: MINUTE_MS,
    limit: 120,
    message: 'Demasiadas peticiones. Espera un momento',
    skip: isInternalRequest
})

/* Exportamos los limitadores para el router, e isInternalRequest para el endpoint de los recordatorios
(controllers/reminders.js) y para sus tests */
module.exports = {
    createReservationLimiter,
    changeReservationLimiter,
    readLimiter,
    isInternalRequest
}
