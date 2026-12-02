
'use server'

import { redirect } from 'next/navigation'
import { ROUTES } from '@const/routes.js'
import { checkAdminLogin } from '@lib/admin-password.js'
import { createSession, deleteSession } from '@lib/admin-session.js'

/* Acciones de servidor del acceso al panel ('use server'): el formulario del navegador las llama,
pero se ejecutan en el servidor, donde están las variables secretas */

/* Cuánto espera la respuesta cuando el correo o la contraseña fallan: así probar contraseñas a lo bruto va muy lento */
const FAILED_LOGIN_DELAY_MS = 1500

const wait = ms => new Promise( resolve => setTimeout( resolve, ms ) )

/* Entrar. La usa useActionState en el formulario: recibe el estado anterior y los datos del formulario.
Si los datos son correctos, crea la sesión y lleva al panel. Si no, espera un poco y devuelve el error,
siempre el mismo mensaje: no dice si lo que ha fallado es el correo o la contraseña.
También devuelve el correo escrito, para que el formulario no lo borre (la contraseña no, nunca vuelve) */
export const login = async ( previousState, formData ) => {
    const email = String( formData.get( 'email' ) ?? '' )
    const isValid = await checkAdminLogin( email, formData.get( 'password' ) )

    if ( !isValid ) {
        await wait( FAILED_LOGIN_DELAY_MS )
        return { error: 'El correo o la contraseña no son correctos', email }
    }

    await createSession()
    redirect( ROUTES.PANEL )
}

/* Salir: borra la sesión y vuelve a la pantalla de entrar */
export const logout = async () => {
    await deleteSession()
    redirect( ROUTES.PANEL_LOGIN )
}
