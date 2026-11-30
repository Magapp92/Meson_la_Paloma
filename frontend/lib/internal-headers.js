
/* Cabeceras para las peticiones que el servidor de la web hace a la API (la carta, los días libres y "Mi reserva").
Llevan la clave secreta INTERNAL_API_KEY (la misma en el .env de la API): así la API sabe que vienen del servidor
de la web y no las cuenta en su límite de lecturas, que si no compartirían todos los visitantes.
Solo funciona en el servidor: la variable no empieza por NEXT_PUBLIC_, así que Next nunca la pasa al navegador.
Sin clave configurada, no manda nada y la API aplica el límite normal */
export const getInternalHeaders = () => {
    const key = process.env.INTERNAL_API_KEY

    return key ? { 'X-Internal-Key': key } : {}
}
