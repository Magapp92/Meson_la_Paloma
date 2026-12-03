
import 'server-only'
import crypto from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { getAdminConfig } from '@lib/admin-password.js'

/* La sesión del panel de la dueña: una cookie que dice "esta persona ya ha entrado" durante 30 días.
La cookie solo lleva la fecha en que caduca, y una firma hecha con sessionSecret (un texto secreto que solo
conoce el servidor; va dentro del JSON de ADMIN_CONFIG, ver lib/admin-password.js). Si alguien cambia la fecha o se inventa una cookie, la firma no cuadra
y no entra. Nunca lleva la contraseña ni ningún dato personal.
'server-only': este archivo solo puede usarse en el servidor */
const COOKIE_NAME = 'panel_session'
const SESSION_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

/* La firma de un texto: HMAC-SHA256 con el secreto. Sin secreto no hay firma y no se puede entrar */
const sign = value => {
    const secret = getAdminConfig().sessionSecret
    if ( !secret ) return null

    return crypto.createHmac( 'sha256', secret ).update( value ).digest( 'base64url' )
}

/* Crea la sesión al entrar. La cookie es:
- httpOnly: el JavaScript del navegador no puede leerla.
- secure: solo viaja por HTTPS (en local, sin HTTPS, no se pide).
- sameSite 'lax': no se manda en peticiones que vienen de otras webs.
- path '/panel': solo se manda a las páginas del panel */
export const createSession = async () => {
    const expiresAt = new Date( Date.now() + SESSION_DAYS * DAY_MS )
    const value = String( expiresAt.getTime() )
    const signature = sign( value )
    if ( !signature ) throw new Error( 'Falta sessionSecret en ADMIN_CONFIG' )

    const cookieStore = await cookies()
    cookieStore.set( COOKIE_NAME, `${ value }.${ signature }`, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/panel',
        expires: expiresAt
    })
}

/* ¿Hay una sesión válida? Devuelve true o false: la firma tiene que cuadrar y la fecha no puede haber pasado.
cache (de React) hace que, si varias partes de la misma página lo preguntan, solo se compruebe una vez */
export const hasSession = cache( async () => {
    const cookieStore = await cookies()
    const [ value, signature ] = ( cookieStore.get( COOKIE_NAME )?.value ?? '' ).split( '.' )
    const expected = value ? sign( value ) : null

    if ( !signature || !expected ) return false

    const received = Buffer.from( signature )
    const expectedBuffer = Buffer.from( expected )
    const isSigned = received.length === expectedBuffer.length && crypto.timingSafeEqual( received, expectedBuffer )

    return isSigned && Number( value ) > Date.now()
})

/* Borra la sesión al salir */
export const deleteSession = async () => {
    const cookieStore = await cookies()
    cookieStore.delete({ name: COOKIE_NAME, path: '/panel' })
}
