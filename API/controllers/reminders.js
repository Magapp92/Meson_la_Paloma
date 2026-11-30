
/* Controller de los recordatorios: lanzarlos desde fuera de la API.
El temporizador (services/reminder-timer.js) los revisa cada hora mientras la API está encendida.
Pero algunos alojamientos gratuitos "duermen" la API cuando no tiene visitas, y dormida no hay temporizador.
Para eso está este endpoint: un servicio de tareas programadas (cron-job.org, por ejemplo) lo llama cada 30 minutos,
y así los avisos salen igual (y, de paso, la API no llega a dormirse) */
const { sendDueReminders } = require( '../services/reminders' )
const { isInternalRequest } = require( '../middlewares/rate-limit' )
const { fail } = require( './http' )

/* POST /api/reminders/run
Solo con la clave interna (cabecera X-Internal-Key, la misma INTERNAL_API_KEY del .env): sin ella, 401.
Si lo llaman a la vez que el temporizador no pasa nada: cada reserva se "reclama" antes de enviar
(services/reminders.js), así que nunca sale un aviso dos veces.
Responde cuántos avisos ha enviado, cuántos ha dado por hechos sin enviar y cuántos han fallado, sin datos de clientes */
const runReminders = async ( req, res, next ) => {
    try {
        if ( !isInternalRequest( req ) ) return fail( res, 401, 'No autorizado' )

        const result = await sendDueReminders()

        res.status( 200 ).json({
            message: 'Recordatorios revisados',
            data: result
        })
    } catch ( error ) {
        next( error )
    }
}

/* Exportamos el controller para el router */
module.exports = {
    runReminders
}
