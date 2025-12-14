import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { knex } from '../database'
import { checkSessionIdExists } from '../middlewares/check-session-id-exists'

export async function transactionsRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (request, reply) => {
    console.log(`[${request.method}] [${request.url}]`)
  })

  const createTrasanctionBodySchema = z.object({
    title: z.string(),
    amount: z.number(),
    type: z.enum(['credit', 'debit'])
  })

  app.post('/', async (request, reply) => {
    const { title, amount, type } = createTrasanctionBodySchema.parse(request.body)

    let sessionId = request.cookies.sessionId

    if (!sessionId) {
      sessionId = randomUUID()
    }

    reply.setCookie('sessionId', sessionId, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7 // 7 days
    })

    await knex('transactions')
      .insert({
        id: crypto.randomUUID(),
        title,
        amount: type === 'credit' ? amount : amount * -1,
        session_id: sessionId
      })

    return reply.status(201).send()

  })

  app.get('/', { preHandler: [checkSessionIdExists] }, async (request, reply) => {

    const { sessionId } = request.cookies


    const transactions = await knex('transactions').select('*').where('session_id', sessionId)
    return { transactions }
  })

  app.get('/summary', { preHandler: [checkSessionIdExists] }, async (request, reply) => {
    const { sessionId } = request.cookies
    const summary = await knex('transactions')
      .where('session_id', sessionId)
      .sum('amount', { as: 'amount' })
      .first()

    return { summary }
  })

  app.get('/:id', { preHandler: [checkSessionIdExists] }, async (request, reply) => {
    const getTransactionParamsSchema = z.object({
      id: z.uuid()
    })

    const { sessionId } = request.cookies

    const { id } = getTransactionParamsSchema.parse(request.params)
    const transaction = await knex('transactions')
      .where({
        id,
        session_id: sessionId
      })
      .first()

    return { transaction }
  })

}
