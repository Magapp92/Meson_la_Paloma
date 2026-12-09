
/* La ruta /panel/reservas/nueva muestra la vista PanelNewReservation (comprueba la sesión antes de enseñar nada).
Puede llevar el día ya puesto: /panel/reservas/nueva?dia=2026-12-10 (el de la agenda desde la que se viene) */
export { PanelNewReservation as default } from '@views/panel/panel-new-reservation.jsx'

/* Título de la pestaña ("Apuntar una reserva · Mesón La Paloma"). El noindex lo pone el layout del panel */
export const metadata = {
    title: 'Apuntar una reserva'
}
