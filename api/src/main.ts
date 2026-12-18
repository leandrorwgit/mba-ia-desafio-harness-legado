import { runtime } from './config/runtime'
import { app } from './container'

const port = runtime.PORT

app.listen(port, () => {
  console.log(`API rodando na porta ${port}`)
})
