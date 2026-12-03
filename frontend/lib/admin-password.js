
import 'server-only'
import crypto from 'node:crypto'
import { promisify } from 'node:util'

/* Comprueba el correo y la contraseña de la dueña para entrar en el panel.
Solo hay una usuaria, así que sus datos no van en la base de datos sino en una variable de entorno, ADMIN_CONFIG,
cuyo valor es un JSON con tres datos (lo genera entero scripts/hash-password.mjs):
- email: su correo.
- passwordHash: la contraseña cifrada con scrypt, con la forma 'scrypt:sal:resultado'. La contraseña real no se guarda.
- sessionSecret: el secreto con el que se firma la cookie de la sesión (lo usa lib/admin-session.js).
La variable vive en el .env.local y, al publicar, en Vercel: nunca en GitHub.
'server-only' hace que Next dé un error si algún componente del navegador intentara importar este archivo */
const scrypt = promisify( crypto.scrypt )

/* Largo del resultado de scrypt, en bytes. Tiene que ser el mismo que usa scripts/hash-password.mjs */
const KEY_LENGTH = 64

/* Lee el JSON de ADMIN_CONFIG. Si falta o está mal escrito, devuelve un objeto vacío: así nadie puede entrar
y la web no se rompe. Lo usa también lib/admin-session.js para el secreto de la sesión */
export const getAdminConfig = () => {
    try {
        return JSON.parse( process.env.ADMIN_CONFIG ?? '{}' ) ?? {}
    } catch {
        return {}
    }
}

/* ¿Son correctos el correo y la contraseña? Devuelve true o false.
- El correo se compara sin mayúsculas ni espacios.
- scrypt se calcula SIEMPRE, también si el correo no coincide: así la respuesta tarda lo mismo
  y nadie puede saber por el tiempo si ha acertado el correo.
- timingSafeEqual compara los dos resultados sin dar pistas por el tiempo que tarda.
Si falta ADMIN_CONFIG o sus datos tienen otra forma, nadie puede entrar */
export const checkAdminLogin = async ( email, password ) => {
    const config = getAdminConfig()
    const [ method, salt, expected ] = String( config.passwordHash ?? '' ).split( ':' )
    const adminEmail = String( config.email ?? '' ).trim().toLowerCase()

    if ( method !== 'scrypt' || !salt || !expected || !adminEmail ) return false

    const received = await scrypt( String( password ?? '' ), Buffer.from( salt, 'base64url' ), KEY_LENGTH )
    const expectedBuffer = Buffer.from( expected, 'base64url' )

    const isPasswordOk = expectedBuffer.length === received.length && crypto.timingSafeEqual( expectedBuffer, received )
    const isEmailOk = String( email ?? '' ).trim().toLowerCase() === adminEmail

    return isPasswordOk && isEmailOk
}
