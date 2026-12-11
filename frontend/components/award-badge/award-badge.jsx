
import Image from 'next/image'
import './award-badge.css'

/* Ficha del mesón en Restaurant Guru, que da la insignia */
const AWARD = Object.freeze({
    href: 'https://es.restaurantguru.com/Mesonlapaloma-Madrid',
    year: 2026,
    title: 'Recomendado'
})

/* Insignia "Recomendado" de Restaurant Guru: un círculo con la estrella, el año, el título y el nombre del mesón.
Es la misma que da Restaurant Guru para pegar en la web, pero hecha con nuestro HTML y CSS, y la estrella guardada
en public/img: así no se cargan archivos de su servidor en cada visita. Toda la insignia es un único enlace a la ficha */
export const AwardBadge = () => {

    return (
        <a href={AWARD.href} className="AwardBadge" target="_blank" rel="noopener noreferrer"
            title="Ver el mesón en Restaurant Guru">
            {/* La estrella es decorativa: el texto de la insignia ya dice lo que es */}
            <Image className="AwardBadge-star" src="/img/restaurant-guru-star.svg" alt="" width={36} height={36} unoptimized />
            <span className="AwardBadge-top">Restaurant Guru {AWARD.year}</span>
            <span className="AwardBadge-title">{AWARD.title}</span>
            <span className="AwardBadge-name">Mesón La Paloma</span>
        </a>
    )
}
