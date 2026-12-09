
/* Cabeceras para las peticiones que el servidor de la web hace a la API: la carta, los días libres, "Mi reserva"
y todo lo del panel de la dueña (sus páginas y sus acciones).
Llevan la clave secreta INTERNAL_API_KEY (la misma en el .env de la API), que sirve para dos cosas:
- La API sabe que vienen del servidor de la web y no las cuenta en su límite de lecturas, que si no compartirían todos los visitantes.
- En las rutas privadas del panel (/api/admin/…) es lo que da permiso: sin ella, la API responde 401.
Solo funciona en el servidor: la variable no empieza por NEXT_PUBLIC_, así que Next nunca la pasa al navegador.
Sin clave configurada, no manda nada: la API aplica el límite normal y el panel no puede usar sus rutas */
export const getInternalHeaders = () => {
    const key = process.env.INTERNAL_API_KEY

    return key ? { 'X-Internal-Key': key } : {}
}
