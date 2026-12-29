import { build, preview } from 'vite'

export default async function setup() {
  const output = { outDir: '.test-build' }
  await build({ logLevel: 'error', build: output })
  const server = await preview({
    build: output,
    preview: { host: '127.0.0.1', port: 5181, strictPort: true },
  })
  return () => server.close()
}
