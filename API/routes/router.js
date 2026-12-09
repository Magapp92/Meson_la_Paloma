
/* Router con todos los endpoints de la API. Cuelgan de /api (lo pone app.js) */
const express = require( 'express' )
const { getMenu } = require( '../controllers/menu' )
const { getAvailability, getDays } = require( '../controllers/availability' )
const { postReservation, getReservation, cancelReservation, updateReservation } = require( '../controllers/reservations' )
const { runReminders } = require( '../controllers/reminders' )
const { getBlocks, postBlock, getAffectedReservations, deleteBlock } = require( '../controllers/blocks' )
const { getDayAgenda, postOwnerReservation, updateOwnerReservation, cancelOwnerReservation } = require( '../controllers/admin-reservations' )
const { fail } = require( '../controllers/http' )
const { createReservationLimiter, changeReservationLimiter, readLimiter, isInternalRequest } = require( '../middlewares/rate-limit' )

const router = express.Router()

/* Cada ruta lleva delante su límite de peticiones (middlewares/rate-limit.js):
las lecturas, readLimiter; crear, createReservationLimiter; modificar y cancelar, changeReservationLimiter */

/* Ruta de prueba: si responde, la API está en marcha */
router.route( '/' )
    .get( readLimiter, ( req, res ) => {
        res.status( 200 ).json({
            message: 'API del Mesón La Paloma en marcha',
            data: null
        })
    })

/* La carta */
router.route( '/menu' )
    .get( readLimiter, getMenu )

/* Los días en los que se puede reservar */
router.route( '/days' )
    .get( readLimiter, getDays )

/* Las horas libres para reservar: ?date=AAAA-MM-DD&partySize=4 */
router.route( '/availability' )
    .get( readLimiter, getAvailability )

/* Las reservas: crear una nueva */
router.route( '/reservations' )
    .post( createReservationLimiter, postReservation )

/* Una reserva, con el código secreto del enlace del correo: leerla y, con PATCH, cambiar el día, la hora y las personas */
router.route( '/reservations/:token' )
    .get( readLimiter, getReservation )
    .patch( changeReservationLimiter, updateReservation )

/* Cancelar una reserva desde "Mi reserva". Es PATCH porque cambia una parte de la reserva (su estado), no la borra.
Comparte el límite con modificar: los dos cuentan como cambios */
router.route( '/reservations/:token/cancel' )
    .patch( changeReservationLimiter, cancelReservation )

/* Lanzar los recordatorios desde un servicio de tareas programadas, con la clave interna.
Lleva el límite de lecturas: la llamada con la clave no cuenta, y quien pruebe sin ella queda frenado */
router.route( '/reminders/run' )
    .post( readLimiter, runReminders )

/* Las rutas del panel de la dueña (/api/admin/…). Solo con la clave interna: las llama el servidor de la web,
que antes comprueba que la dueña ha entrado. Sin la clave, 401. Llevan el límite de lecturas delante:
la llamada con la clave no cuenta, y quien pruebe sin ella queda frenado */
const requireInternal = ( req, res, next ) => isInternalRequest( req ) ? next() : fail( res, 401, 'No autorizado' )

router.use( '/admin', readLimiter, requireInternal )

/* Los bloqueos: verlos y crear uno nuevo */
router.route( '/admin/blocks' )
    .get( getBlocks )
    .post( postBlock )

/* Las reservas que caerían dentro de un cierre, antes de crearlo (para avisar a la dueña).
Va antes de /admin/blocks/:id por precaución: hoy /:id solo tiene DELETE y no se confundirían,
pero si algún día tuviera GET, "affected" se tomaría como un id si estuviera después */
router.route( '/admin/blocks/affected' )
    .get( getAffectedReservations )

/* La agenda de un día para el panel (?date=AAAA-MM-DD) y apuntar una reserva en persona */
router.route( '/admin/reservations' )
    .get( getDayAgenda )
    .post( postOwnerReservation )

/* Cambiar una reserva desde el panel */
router.route( '/admin/reservations/:id' )
    .patch( updateOwnerReservation )

/* Cancelar una reserva desde el panel. Si es de la web, el cliente recibe su correo de cancelación */
router.route( '/admin/reservations/:id/cancel' )
    .patch( cancelOwnerReservation )

/* Un bloqueo: borrarlo */
router.route( '/admin/blocks/:id' )
    .delete( deleteBlock )

module.exports = {
    router
}
