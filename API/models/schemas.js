
const mongoose = require( 'mongoose' )
const { BOOKING_RULES, FIELD_LIMITS } = require( '../services/booking-rules' )

/* Schema de cada plato: nombre, nota opcional y sus precios.
prices es una lista: un precio o, si la categoría tiene priceLabels, uno por columna (Normal / Montado…).
_id false: los platos van dentro de su categoría y no necesitan id propio */
const dishSchema = new mongoose.Schema(
    {
        name: { type: mongoose.Schema.Types.String, required: true },
        note: { type: mongoose.Schema.Types.String },
        prices: { type: [ mongoose.Schema.Types.Number ], required: true }
    },
    {
        _id: false
    }
)

/* Schema de cada categoría de la carta, con sus platos dentro.
slug es el nombre corto de la categoría (bocadillos, pescado-y-marisco…): el ancla de su enlace en el índice.
order dice en qué posición sale en la carta */
const menuCategorySchema = new mongoose.Schema(
    {
        _id: { type: mongoose.Schema.Types.ObjectId, auto: true },
        slug: { type: mongoose.Schema.Types.String, required: true, unique: true },
        title: { type: mongoose.Schema.Types.String, required: true },
        order: { type: mongoose.Schema.Types.Number, required: true },
        priceLabels: { type: [ mongoose.Schema.Types.String ], default: undefined },
        note: { type: mongoose.Schema.Types.String },
        dishes: { type: [ dishSchema ], required: true }
    },
    {
        collection: 'menu',
        collation: {
            locale: 'es',
            strength: 2
        },
        versionKey: false
    }
)

/* Schema de cada mesa del comedor: su número y cuántas personas caben.
active permite retirar una mesa (por obras, por ejemplo) sin borrarla */
const tableSchema = new mongoose.Schema(
    {
        _id: { type: mongoose.Schema.Types.ObjectId, auto: true },
        number: { type: mongoose.Schema.Types.Number, required: true, unique: true },
        seats: { type: mongoose.Schema.Types.Number, required: true, min: 2 },
        active: { type: mongoose.Schema.Types.Boolean, default: true }
    },
    {
        collection: 'tables',
        versionKey: false
    }
)

/* Schema de cada reserva.
date va como texto AAAA-MM-DD y time como HH:MM, en hora de Madrid: así una reserva del día 5
es siempre del día 5, esté donde esté el servidor.
table (opcional) es el número de una mesa: solo lo tienen reservas antiguas. Las reservas ya no ocupan una mesa concreta
sino personas del aforo, porque la dueña coloca y junta las mesas en el momento.
token es el código secreto del enlace para modificar o cancelar.
Los maxlength repiten los máximos de la validación (FIELD_LIMITS): por si algún día se guarda una reserva sin pasar por ella.
emailFailedAt (opcional) es cuándo falló el último correo de la reserva: así el mesón puede ver a quién no le ha llegado y avisarle.
expiresAt es cuándo se borra la reserva: al empezar en Madrid el día siguiente a date (services/madrid-time.js).
Lo pone la API al crear y lo recalcula al modificar; al cancelar no cambia, así que las canceladas se borran igual.
privacyAcceptedAt y privacyPolicyVersion son cuándo aceptó el cliente la política de privacidad y qué versión:
la ley pide poder demostrarlo. Los pone la API al crear la reserva y no cambian al modificarla.
source dice de dónde viene la reserva:
- 'web': la hace el cliente en la web (el valor por defecto, así las reservas de antes cuentan como web).
- 'owner': la apunta la dueña en el panel (en persona o por teléfono). Puede ser de cualquier tamaño y no recibe correos:
  el correo es opcional, y la aceptación de la privacidad (que se gestiona en persona) no se pide.
  Por eso esos campos son obligatorios solo en las de la web.
durationMinutes es cuánto tiempo ocupa la reserva: 90 minutos por defecto, como las de la web; la dueña puede cambiarlo.
timestamps añade createdAt y updatedAt solos */

/* ¿Es una reserva de la web? Para los campos que solo son obligatorios en ellas. Va con function (no flecha)
porque Mongoose la llama con this = la reserva */
function isWebReservation(){
    return this.source !== 'owner'
}

const reservationSchema = new mongoose.Schema(
    {
        _id: { type: mongoose.Schema.Types.ObjectId, auto: true },
        source: { type: mongoose.Schema.Types.String, enum: [ 'web', 'owner' ], default: 'web' },
        date: { type: mongoose.Schema.Types.String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
        time: { type: mongoose.Schema.Types.String, required: true, match: /^\d{2}:\d{2}$/ },
        durationMinutes: { type: mongoose.Schema.Types.Number, min: 15, max: 12 * 60, default: BOOKING_RULES.durationMinutes },
        /* Personas: en la web, de 2 a 6 (las reglas de la web); las de la dueña, de 1 a 50 (un grupo grande o un evento) */
        partySize: {
            type: mongoose.Schema.Types.Number,
            required: true,
            validate: {
                validator: function( value ){
                    return isWebReservation.call( this )
                        ? value >= BOOKING_RULES.minPartySize && value <= BOOKING_RULES.maxPartySize
                        : value >= 1 && value <= 50
                },
                message: 'Número de personas fuera de lo permitido'
            }
        },
        name: { type: mongoose.Schema.Types.String, required: true, trim: true, maxlength: FIELD_LIMITS.name },
        phone: { type: mongoose.Schema.Types.String, required: true, trim: true, maxlength: FIELD_LIMITS.phone },
        email: { type: mongoose.Schema.Types.String, required: isWebReservation, trim: true, lowercase: true, maxlength: FIELD_LIMITS.email, match: /^\S+@\S+\.\S+$/ },
        notes: { type: mongoose.Schema.Types.String, trim: true, maxlength: FIELD_LIMITS.notes, default: '' },
        table: { type: mongoose.Schema.Types.Number },
        status: { type: mongoose.Schema.Types.String, enum: [ 'confirmed', 'cancelled' ], default: 'confirmed' },
        token: { type: mongoose.Schema.Types.String, required: true, unique: true },
        reminderSent: { type: mongoose.Schema.Types.Boolean, default: false },
        emailFailedAt: { type: mongoose.Schema.Types.Date },
        expiresAt: { type: mongoose.Schema.Types.Date, required: true },
        privacyAcceptedAt: { type: mongoose.Schema.Types.Date, required: isWebReservation },
        privacyPolicyVersion: { type: mongoose.Schema.Types.String, required: isWebReservation }
    },
    {
        collection: 'reservations',
        timestamps: true,
        versionKey: false
    }
)

/* Índice para buscar rápido las reservas de un día (lo que más se consulta al calcular los huecos) */
reservationSchema.index({ date: 1, status: 1 })

/* Índice TTL: borra cada reserva cuando llega su expiresAt (expireAfterSeconds 0: justo en ese momento, sin esperar más).
MongoDB revisa los TTL cada unos 60 segundos y borra los documentos vencidos él solo, sin tareas programadas nuestras.
El recordatorio no se ve afectado: se envía antes de la reserva, y la reserva no se borra hasta que acaba su día */
reservationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

/* Schema de cada bloqueo: un tramo en el que el mesón no acepta reservas por la web (vacaciones, un evento…).
start y end son un momento en hora de Madrid, como texto 'AAAA-MM-DD HH:MM'. Así se comparan con < y > igual que las horas
de las reservas, y un bloqueo del día 10 es siempre del día 10, esté donde esté el servidor.
- start: cuándo empieza el bloqueo.
- end: cuándo se vuelve a abrir. Es el primer momento libre, no el último cerrado: unas vacaciones del 10 al 25 de agosto
  van de '2026-08-10 00:00' a '2026-08-26 00:00', y un evento de 17:00 a 23:00 va de '… 17:00' a '… 23:00'.
- reason (opcional): el motivo, para que la dueña lo reconozca en la lista ("Vacaciones", "Evento de Ana").
- expiresAt: cuándo se borra solo, al empezar el día siguiente al del final (lo calcula la API, como en las reservas).
timestamps añade createdAt y updatedAt solos */
const blockSchema = new mongoose.Schema(
    {
        _id: { type: mongoose.Schema.Types.ObjectId, auto: true },
        start: { type: mongoose.Schema.Types.String, required: true, match: /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/ },
        end: { type: mongoose.Schema.Types.String, required: true, match: /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/ },
        reason: { type: mongoose.Schema.Types.String, trim: true, maxlength: 80, default: '' },
        expiresAt: { type: mongoose.Schema.Types.Date, required: true }
    },
    {
        collection: 'blocks',
        timestamps: true,
        versionKey: false
    }
)

/* Índice para buscar rápido los bloqueos que aún no han terminado (los que tienen el final por delante) */
blockSchema.index({ end: 1 })

/* Índice TTL: borra cada bloqueo cuando llega su expiresAt, igual que las reservas */
blockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

module.exports = {
    menuCategorySchema,
    tableSchema,
    reservationSchema,
    blockSchema
}
