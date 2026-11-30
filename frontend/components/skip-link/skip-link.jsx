
import './skip-link.css'

/* Enlace "Saltar al contenido": es lo primero que encuentra el tabulador en cada página.
No se ve hasta que recibe el foco, y lleva directo al contenido (#contenido, en el layout de (site))
sin tener que pasar por todos los enlaces de la cabecera */
export const SkipLink = () => {

    return (
        <a href="#contenido" className="SkipLink">Saltar al contenido</a>
    )
}
