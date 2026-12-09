
/* La ruta /panel/reservas/cambiar muestra la vista PanelEditReservation (comprueba la sesión antes de enseñar nada).
Lleva el día y la reserva: /panel/reservas/cambiar?dia=2026-12-12&id=… (se llega desde el botón de la agenda) */
export { PanelEditReservation as default } from '@views/panel/panel-edit-reservation.jsx'

/* Título de la pestaña ("Cambiar una reserva · Mesón La Paloma"). El noindex lo pone el layout del panel */
export const metadata = {
    title: 'Cambiar una reserva'
}
