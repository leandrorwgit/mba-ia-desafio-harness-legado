import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const user = async (email: string, name: string, password: string, role: 'admin' | 'agent' | 'customer') => prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role,
    },
  })
  const admin = await user('admin@balcao.dev', 'Admin', 'Admin@123', 'admin')
  const agent = await user('agente@balcao.dev', 'Ana Atendente', 'Agente@123', 'agent')
  const customer = await user('cliente@balcao.dev', 'Carlos Cliente', 'Cliente@123', 'customer')

  const firstTitle = 'Não consigo emitir a segunda via do boleto'
  if (!await prisma.ticket.findFirst({ where: { title: firstTitle, customerId: customer.id } })) {
    await prisma.ticket.create({
      data: {
      title: firstTitle,
      description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
      customerId: customer.id,
      },
    })
  }

  const secondTitle = 'Erro ao salvar o perfil'
  if (!await prisma.ticket.findFirst({ where: { title: secondTitle, customerId: customer.id } })) {
    await prisma.ticket.create({
      data: {
      title: secondTitle,
      description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
      status: 'in_progress',
      category: 'technical',
      priority: 'medium',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
      },
      },
    })
  }

  const thirdTitle = 'Dúvida sobre troca de senha'
  if (!await prisma.ticket.findFirst({ where: { title: thirdTitle, customerId: customer.id } })) {
    await prisma.ticket.create({
      data: {
      title: thirdTitle,
      description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
      status: 'resolved',
      category: 'account',
      priority: 'low',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [
          { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
          { authorId: customer.id, body: 'Obrigado!' },
        ],
      },
      },
    })
  }

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
