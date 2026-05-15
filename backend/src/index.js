import 'dotenv/config'
import Fastify from 'fastify'
import websocketPlugin from '@fastify/websocket'
import { translateRoute } from './routes/translate.js'

const fastify = Fastify({
  logger: {
    level: process.env.NODE_ENV === 'production' ? 'warn' : 'info'
  }
})

await fastify.register(websocketPlugin)
await fastify.register(translateRoute)

fastify.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

const PORT = parseInt(process.env.PORT ?? '3000', 10)

try {
  await fastify.listen({ port: PORT, host: '0.0.0.0' })
  console.log(`SpkBD backend running on port ${PORT}`)
} catch (err) {
  fastify.log.error(err)
  process.exit(1)
}
