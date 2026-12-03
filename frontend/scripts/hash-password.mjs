
/* Prepara la variable secreta del panel de la dueña, ADMIN_CONFIG. Se lanza a mano desde la carpeta frontend:
    node scripts/hash-password.mjs
Pide el correo y la contraseña (la contraseña no se guarda en ningún archivo) y escribe ADMIN_CONFIG:
un JSON con tres datos que lee lib/admin-password.js:
- email: el correo con el que entra la dueña.
- passwordHash: la contraseña cifrada con scrypt, con una sal al azar: 'scrypt:sal:resultado'.
  Con ella el servidor puede comprobar la contraseña sin guardarla.
- sessionSecret: un texto al azar para firmar la cookie de la sesión.
Se copia a mano en el .env.local y, al publicar, en las variables de Vercel. Nunca en GitHub.
Para cambiar la contraseña, se vuelve a lanzar y se cambia ADMIN_CONFIG entero
(con el secreto nuevo, las sesiones abiertas se cierran y hay que volver a entrar) */
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { createInterface } from 'node:readline/promises'

/* El mismo largo que usa lib/admin-password.js para comprobarla */
const KEY_LENGTH = 64
const MIN_LENGTH = 12

const scrypt = promisify( crypto.scrypt )
const prompt = createInterface({ input: process.stdin, output: process.stdout })

const email = ( await prompt.question( 'Correo de la dueña: ' ) ).trim().toLowerCase()
const password = await prompt.question( `Contraseña del panel (mínimo ${ MIN_LENGTH } caracteres): ` )
prompt.close()

if ( !/^\S+@\S+\.\S+$/.test( email ) ) {
    console.error( 'El correo no parece válido' )
    process.exit( 1 )
}

if ( password.length < MIN_LENGTH ) {
    console.error( `La contraseña es demasiado corta: tiene que tener al menos ${ MIN_LENGTH } caracteres` )
    process.exit( 1 )
}

const salt = crypto.randomBytes( 16 )
const hash = await scrypt( password, salt, KEY_LENGTH )

const config = JSON.stringify({
    email,
    passwordHash: `scrypt:${ salt.toString( 'base64url' ) }:${ hash.toString( 'base64url' ) }`,
    sessionSecret: crypto.randomBytes( 32 ).toString( 'base64url' )
})

/* Limpiamos la pantalla para que la contraseña escrita no se quede a la vista */
console.clear()
console.log( 'En el .env.local, copia esta línea entera (con las comillas simples):' )
console.log( '' )
console.log( `ADMIN_CONFIG='${ config }'` )
console.log( '' )
console.log( 'En Vercel: nombre ADMIN_CONFIG y, como valor, solo el JSON (sin las comillas simples):' )
console.log( '' )
console.log( config )
