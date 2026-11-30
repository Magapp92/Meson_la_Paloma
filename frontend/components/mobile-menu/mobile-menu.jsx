
'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { NAV_LINKS, isActiveLink } from '@const/navigation.js'
import './mobile-menu.css'

/* Menú del móvil: el botón hamburguesa y, al pulsarlo, los enlaces a pantalla completa.
Es un componente de cliente porque tiene que recordar si está abierto y responder al clic */
export const MobileMenu = () => {

    const [ isOpen, setIsOpen ] = useState( false )

    const pathname = usePathname()

    /* El botón y el panel, para mover el foco con el teclado */
    const toggleRef = useRef( null )
    const panelRef = useRef( null )

    /* Mientras el menú está abierto: la página de debajo no hace scroll, el teclado se queda dentro del menú
    y, si la pantalla se ensancha hasta el tamaño de escritorio (al girar una tablet), se cierra solo.
    La función del return deshace todo al cerrarlo */
    useEffect(() => {

        if (!isOpen) return

        /* La misma media query que usa el CSS para mostrar el menú del móvil */
        const mobile = window.matchMedia('(max-width: 900px)')

        /* Escape cierra el menú y devuelve el foco al botón (el enlace que lo tenía desaparece al cerrar).
        Tab da la vuelta entre el botón y los enlaces: así el foco no se va a la página tapada por el menú */
        const handleKeys = ( e ) => {
            if (e.key === 'Escape') {
                setIsOpen( false )
                toggleRef.current.focus()
                return
            }

            if (e.key !== 'Tab') return

            const focusables = [ toggleRef.current, ...panelRef.current.querySelectorAll('a') ]
            const first = focusables[0]
            const last = focusables[ focusables.length - 1 ]

            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault()
                last.focus()
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault()
                first.focus()
            }
        }

        /* Si la pantalla deja de cumplir la media query del móvil, cerramos */
        const closeOnDesktop = ( e ) => {
            if (!e.matches) setIsOpen( false )
        }

        document.body.style.overflow = 'hidden'
        document.addEventListener('keydown', handleKeys)
        mobile.addEventListener('change', closeOnDesktop)

        return () => {
            document.body.style.overflow = ''
            document.removeEventListener('keydown', handleKeys)
            mobile.removeEventListener('change', closeOnDesktop)
        }
    }, [isOpen])

    /* Abre el menú si está cerrado y lo cierra si está abierto */
    const toggleMenu = () => {
        setIsOpen( !isOpen )
    }

    const closeMenu = () => {
        setIsOpen( false )
    }

    return (
        <div className="MobileMenu">
            {/* Botón hamburguesa: tres líneas, la última corta y en mostaza. Al abrir el menú se convierte en una X */}
            <button
                ref={toggleRef}
                type="button"
                className={`MobileMenu-toggle ${ isOpen ? 'isOpen' : '' }`}
                aria-label={ isOpen ? 'Cerrar menú' : 'Abrir menú' }
                aria-expanded={isOpen}
                aria-controls="mobile-menu"
                onClick={toggleMenu}
            >
                <span className="MobileMenu-bar"></span>
                <span className="MobileMenu-bar"></span>
                <span className="MobileMenu-bar"></span>
            </button>
            {/* En el panel agrupamos los enlaces grandes y numerados; solo existe mientras el menú está abierto */}
            { isOpen &&
                <nav ref={panelRef} id="mobile-menu" className="MobileMenu-panel" aria-label="Principal">
                    <ol className="MobileMenu-list">
                        { NAV_LINKS.map( ( link, index ) => {

                            const isActive = isActiveLink( link.href, pathname )

                            return (
                                <li key={link.text}>
                                    <Link
                                        href={link.href}
                                        className={`MobileMenu-link ${ isActive ? 'isActive' : '' }`}
                                        aria-current={ isActive ? 'page' : undefined }
                                        title={link.title}
                                        onClick={closeMenu}
                                    >
                                        <span className="MobileMenu-number">{ String(index + 1).padStart(2, '0') }</span>
                                        {link.text}
                                    </Link>
                                </li>
                            )
                        })}
                    </ol>
                </nav>
            }
        </div>
    )
}
