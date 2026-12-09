
/* La ruta /panel/reservas muestra la vista PanelAgenda (comprueba la sesión antes de enseñar nada).
El día va en la dirección: /panel/reservas?dia=2026-12-12. Sin día, la agenda de hoy */
export { PanelAgenda as default } from '@views/panel/panel-agenda.jsx'

/* Título de la pestaña ("Reservas · Mesón La Paloma"). El noindex lo pone el layout del panel */
export const metadata = {
    title: 'Reservas'
}
