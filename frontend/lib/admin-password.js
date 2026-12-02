
import 'server-only'
import crypto from 'node:crypto'
import { promisify } from 'node:util'

/* Comprueba el correo y la contraseña de la dueña para entrar en el panel.
Solo hay una usuaria, así que sus datos van en las variables de entorno, no en la base de datos:
- ADMIN_EMAIL: su correo.
- ADMIN_PASSWORD_HASH: la contraseña cifrada con scrypt, con la forma 'scrypt:sal:resultado'.
  La genera scripts/hash-password.mjs. La contraseña real no se guarda en ningún sitio.
'server-only' hace que Next dé un error si algún componente del navegador intentara importar este archivo */
const scrypt = promisify( crypto.scrypt )

/* Largo del resultado de scrypt, en bytes. Tiene que ser el mismo que usa scripts/hash-password.mjs */
const KEY_LENGTH = 64

/* ¿Son correctos el correo y la contraseña? Devuelve true o false.
- El correo se compara sin mayúsculas ni espacios.
- scrypt se calcula SIEMPRE, también si el correo no coincide: así la respuesta tarda lo mismo
  y nadie puede saber por el tiempo si ha acertado el correo.
- timingSafeEqual compara los dos resultados sin dar pistas por el tiempo que tarda.
Si faltan las variables de entorno o tienen otra forma, nadie puede entrar */
export const checkAdminLogin = async ( email, password ) => {
    const [ method, salt, expected ] = ( process.env.ADMIN_PASSWORD_HASH ?? '' ).split( ':' )
    const adminEmail = ( process.env.ADMIN_EMAIL ?? '' ).trim().toLowerCase()

    if ( method !== 'scrypt' || !salt || !expected || !adminEmail ) return false

    const received = await scrypt( String( password ?? '' ), Buffer.from( salt, 'base64url' ), KEY_LENGTH )
    const expectedBuffer = Buffer.from( expected, 'base64url' )

    const isPasswordOk = expectedBuffer.length === received.length && crypto.timingSafeEqual( expectedBuffer, received )
    const isEmailOk = String( email ?? '' ).trim().toLowerCase() === adminEmail

    return isPasswordOk && isEmailOk
}
