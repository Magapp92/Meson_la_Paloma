
/* Prepara las dos variables secretas del panel de la dueña. Se lanza a mano desde la carpeta frontend:
    node scripts/hash-password.mjs
Pide la contraseña (no se guarda en ningún archivo) y escribe en la consola:
- ADMIN_PASSWORD_HASH: la contraseña cifrada con scrypt, con una sal al azar: 'scrypt:sal:resultado'.
  Con ella el servidor puede comprobar la contraseña sin guardarla.
- ADMIN_SESSION_SECRET: un texto al azar para firmar la cookie de la sesión.
Esas dos líneas se copian a mano en el .env.local (y, al publicar, en las variables de Vercel).
Para cambiar la contraseña, se vuelve a lanzar y se cambia ADMIN_PASSWORD_HASH */
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { createInterface } from 'node:readline/promises'

/* El mismo largo que usa lib/admin-password.js para comprobarla */
const KEY_LENGTH = 64
const MIN_LENGTH = 12

const scrypt = promisify( crypto.scrypt )
const prompt = createInterface({ input: process.stdin, output: process.stdout })

const password = await prompt.question( `Contraseña del panel (mínimo ${ MIN_LENGTH } caracteres): ` )
prompt.close()

if ( password.length < MIN_LENGTH ) {
    console.error( `La contraseña es demasiado corta: tiene que tener al menos ${ MIN_LENGTH } caracteres` )
    process.exit( 1 )
}

const salt = crypto.randomBytes( 16 )
const hash = await scrypt( password, salt, KEY_LENGTH )

/* Limpiamos la pantalla para que la contraseña escrita no se quede a la vista */
console.clear()
console.log( 'Copia estas dos líneas en el .env.local:' )
console.log( '' )
console.log( `ADMIN_PASSWORD_HASH=scrypt:${ salt.toString( 'base64url' ) }:${ hash.toString( 'base64url' ) }` )
console.log( `ADMIN_SESSION_SECRET=${ crypto.randomBytes( 32 ).toString( 'base64url' ) }` )
