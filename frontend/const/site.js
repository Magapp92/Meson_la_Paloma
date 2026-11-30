
/* Dirección pública de la web (SITE_URL del .env.local), sin barra al final. La usan el layout (metadataBase),
el sitemap y el robots para armar direcciones completas. Si falta, la de local */
export const SITE_URL = process.env.SITE_URL || 'http://localhost:3000'
