
/* Direcciones de las páginas de la web, en un solo sitio para no repetirlas en cada enlace.
Cada página nueva añade aquí su línea */
export const ROUTES = Object.freeze({
    HOME: '/',
    FOOD_MENU: '/carta',
    EXPERIENCES: '/experiencias',
    ABOUT: '/nosotros',
    EVENTS: '/menus-y-eventos',
    BOOKING: '/reservar',
    LEGAL_NOTICE: '/aviso-legal',
    PRIVACY: '/privacidad',
    COOKIES: '/cookies',
    /* El panel de la dueña: privado, fuera del menú y del sitemap */
    PANEL: '/panel',
    PANEL_LOGIN: '/panel/entrar',
    PANEL_CLOSURES: '/panel/cierres',
    PANEL_NEW_CLOSURE: '/panel/cierres/nuevo',
    PANEL_AGENDA: '/panel/reservas',
    PANEL_NEW_RESERVATION: '/panel/reservas/nueva',
    PANEL_EDIT_RESERVATION: '/panel/reservas/cambiar'
})
