/* Mesas del comedor que se pueden reservar: 5 mesas de 5 (25 comensales). Lo que cuenta es el total, el aforo:
la dueña junta las mesas según cada reserva. La barra y las 2 plazas que faltan hasta 27 quedan para quien llega sin reservar.
Son los datos que el script seed.js guarda en MongoDB */
const TABLES = [
    { number: 1, seats: 5 },
    { number: 2, seats: 5 },
    { number: 3, seats: 5 },
    { number: 4, seats: 5 },
    { number: 5, seats: 5 }
]

module.exports = {
    TABLES
}
