import { experiences, projects } from './portfolioData.ts'

type Localized = Record<'es' | 'en', string>
type ProfileAnswer = {
  title: Localized
  description: Localized
  technologies?: string[]
  openProject?: string
  openHighlight?: boolean
  projectIds: string[]
  experienceIds?: string[]
}

export type ProfileQuestion = 'challenge' | 'urbaniaChallenge' | 'kenduitChallenge' | 'featuredProject' | 'measuredImpact' | 'architectureDecision' | 'usage' | 'favorites' | 'strength' | 'ai' | 'production' | 'english' | 'backend' | 'frontend' | 'cloud'

export const technologyUsage = [...new Set([...projects, ...experiences].flatMap(entry => entry.technologies))]
  .map(name => ({
    name,
    projects: projects.filter(project => project.technologies.includes(name)),
    roles: experiences.filter(role => role.technologies.includes(name)),
  }))
  .sort((a, b) => b.projects.length + b.roles.length - a.projects.length - a.roles.length || b.roles.length - a.roles.length)

const mostUsed = technologyUsage.slice(0, 2)
const commonlyUsed = mostUsed.map(entry => entry.name)
const commonProjects = projects.filter(project => mostUsed.some(entry => entry.projects.includes(project))).map(project => project.id)
const commonRoles = experiences.filter(role => mostUsed.some(entry => entry.roles.includes(role))).map(role => role.id)

export const profileAnswers: Record<ProfileQuestion, ProfileAnswer> = {
  featuredProject: {
    title: { es: 'Empezaría por Urbania', en: 'I’d start with Urbania' },
    description: {
      es: 'Lo construí desde cero. El equipo pasó a seguir cientos de proyectos en un solo lugar y a preparar presupuestos y cronogramas en minutos. Urbi consulta y cita los reglamentos.',
      en: 'I built it from scratch. The team could track hundreds of projects in one place and prepare budgets and schedules in minutes. Urbi retrieves and cites regulations.',
    },
    projectIds: ['urbaniaplaneacion-saas'],
    experienceIds: ['urbaniaplaneacion'],
    openProject: 'urbaniaplaneacion-saas',
  },
  challenge: {
    title: { es: 'Reutilizar el contexto en llama.cpp', en: 'Reusing context in llama.cpp' },
    description: {
      es: 'Un reto técnico fue conseguir que el modelo reutilizara el contexto después de reiniciar el servidor. En mi fork de llama.cpp probé guardar la caché y restaurarla desde un archivo. Con el servidor listo, la mediana para responder con un token bajó de 51.6 s a 0.41 s en CPU.',
      en: 'One hard problem was getting the model to reuse its context after a server restart. In my llama.cpp fork I tested saving the cache to disk and restoring it. Once the server was ready, median latency for a one-token response dropped from 51.6 s to 0.41 s on CPU.',
    },
    projectIds: ['ai-legal-research'],
    openProject: 'ai-legal-research',
  },
  measuredImpact: {
    title: { es: 'Medición de la caché en CPU', en: 'Measuring cache reuse on CPU' },
    description: {
      es: 'Medí dos formas de responder con el mismo contexto después de reiniciar el servidor. Para un token, la mediana pasó de 51.57 s al procesar el contexto completo a 0.41 s al restaurarlo desde el archivo. En el caso están el protocolo y el cambio del fork.',
      en: 'I measured two ways to answer with the same context after restarting the server. Median time for one token went from 51.57 s when processing the full context to 0.41 s when restoring it from disk. The case includes the setup and the change in the fork.',
    },
    projectIds: ['ai-legal-research'],
    openProject: 'ai-legal-research',
    openHighlight: true,
  },
  architectureDecision: {
    title: { es: 'Cómo decidí qué fuentes podía consultar Urbi', en: 'How I scoped the sources Urbi can retrieve' },
    description: {
      es: 'La búsqueda se limita al corpus del agente. Ordenamos los fragmentos por similitud y los pasamos al modelo como contexto para que la respuesta pueda citar el reglamento consultado. Puedes recorrer esas tres etapas en el caso de Urbania.',
      en: 'Retrieval stays within the agent’s document collection. We rank passages by similarity and pass them to the model so its answer can cite the regulation it used. You can step through all three stages in the Urbania case.',
    },
    projectIds: ['urbaniaplaneacion-saas'],
    experienceIds: ['urbaniaplaneacion'],
    openProject: 'urbaniaplaneacion-saas',
    openHighlight: true,
  },
  urbaniaChallenge: {
    title: { es: 'Vincular las respuestas de Urbi con el reglamento', en: 'Connecting Urbi’s answers to the regulations' },
    description: {
      es: 'En Urbania, una parte delicada fue que Urbi pudiera respaldar lo que decía. Trabajé en los agentes que recuperan fragmentos de reglamentos y los citan en la respuesta para que se puedan consultar.',
      en: 'One tricky part of Urbania was making sure people could check what Urbi said. I worked on the agents that retrieve passages from regulations and cite them in the answer.',
    },
    projectIds: ['urbaniaplaneacion-saas'],
    experienceIds: ['urbaniaplaneacion'],
    openProject: 'urbaniaplaneacion-saas',
    openHighlight: true,
  },
  kenduitChallenge: {
    title: { es: 'Construir el checkout de KENDUIT', en: 'Building KENDUIT’s checkout' },
    description: {
      es: 'Construí el carrito y el checkout desde cero en Laravel y conecté los artículos del pedido con Stripe Checkout. En otro flujo de la aplicación, integré webhooks para confirmar los pagos desde el servidor.',
      en: 'I built the cart and checkout from scratch in Laravel and connected the order items to Stripe Checkout. In a separate application flow, I integrated webhooks to confirm payments on the server.',
    },
    projectIds: ['kenduit-platform'],
    experienceIds: ['kenduit'],
    openProject: 'kenduit-platform',
  },
  usage: {
    title: { es: commonlyUsed.join(' y '), en: commonlyUsed.join(' and ') },
    description: {
      es: 'Uso mucho TypeScript y Python. En Urbania hice con React y TypeScript las pantallas para seguir expedientes, y usé Python con Django para automatizar tareas con documentos. En KENDUIT, buena parte de mi trabajo de backend ha sido con PHP y Laravel, sobre todo en el carrito, el checkout y las APIs.',
      en: 'I work a lot with TypeScript and Python. At Urbania I built the file-tracking screens with React and TypeScript, and used Python and Django to automate document workflows. At KENDUIT I’ve done much of my backend work in PHP and Laravel, especially on the cart, checkout, and APIs.',
    },
    technologies: commonlyUsed,
    projectIds: commonProjects,
    experienceIds: commonRoles,
  },
  favorites: {
    title: { es: 'Las herramientas con las que trabajo', en: 'The tools I work with' },
    description: {
      es: 'Aún no he publicado cuáles son mis favoritas. Si quieres ver cómo elijo herramientas, Urbania es un buen ejemplo: React y TypeScript para la interfaz, Django para los flujos de expedientes y llama.cpp para ejecutar el modelo en local.',
      en: 'I haven’t published a list of favorites yet. Urbania shows how I choose tools: React and TypeScript for the interface, Django for document workflows, and llama.cpp to run the model locally.',
    },
    technologies: ['React', 'TypeScript', 'Django', 'llama.cpp'],
    projectIds: ['urbaniaplaneacion-saas'],
  },
  strength: {
    title: { es: 'TypeScript', en: 'TypeScript' },
    description: {
      es: 'Diría que TypeScript. Lo usé para construir desde las pantallas de seguimiento de expedientes en Urbania hasta esta consola, donde una pregunta puede filtrar proyectos o cambiar el orden de la página.',
      en: 'I’d say TypeScript. I’ve used it to build everything from Urbania’s file-tracking screens to this console, where a question can filter projects or change the order of the page.',
    },
    technologies: ['TypeScript'],
    projectIds: ['urbaniaplaneacion-saas', 'kenduit-platform', 'portfolio-intent-driven'],
  },
  ai: {
    title: { es: 'IA para documentos e imágenes', en: 'AI for documents and images' },
    description: {
      es: 'En Urbania construí un asistente que cita reglamentos. En OcuScan integré tres modelos de visión en dos flujos de inferencia local. También medí cuánto tiempo ahorra reutilizar el contexto del modelo en mi prototipo de investigación jurídica.',
      en: 'At Urbania I built an assistant that cites regulations. For OcuScan I integrated three vision models into two local inference pipelines. I also measured the time saved by reusing model context in my legal research prototype.',
    },
    projectIds: ['urbaniaplaneacion-saas', 'ai-legal-research', 'portfolio-intent-driven', 'ocuscan'],
    experienceIds: ['urbaniaplaneacion'],
  },
  backend: {
    title: { es: 'APIs de expedientes y comercio', en: 'APIs for document workflows and commerce' },
    description: {
      es: 'En Urbania trabajé con Django y Python para gestionar expedientes y automatizar tareas con documentos. En KENDUIT diseñé APIs REST con Laravel y contribuí a flujos de compra y reservas.',
      en: 'At Urbania I used Django and Python to manage administrative files and automate document workflows. At KENDUIT I designed REST APIs with Laravel and contributed to checkout and booking flows.',
    },
    projectIds: ['urbaniaplaneacion-saas', 'kenduit-platform'],
    experienceIds: ['urbaniaplaneacion', 'kenduit'],
  },
  frontend: {
    title: { es: 'Interfaces para seguir expedientes y explorar proyectos', en: 'Interfaces for tracking files and exploring projects' },
    description: {
      es: 'Con React y TypeScript construí interfaces para expedientes, cronologías y seguimiento de proyectos en Urbania. Aquí usé ese mismo stack para que una pregunta pueda cambiar el orden de las secciones y abrir casos concretos.',
      en: 'I used React and TypeScript to build interfaces for administrative files, timelines, and project tracking at Urbania. I used the same stack here so a question can reorder sections and open specific case studies.',
    },
    projectIds: ['urbaniaplaneacion-saas', 'portfolio-intent-driven'],
    experienceIds: ['urbaniaplaneacion'],
  },
  cloud: {
    title: { es: 'Servidores, despliegues y servicios en la nube', en: 'Servers, deployments, and cloud services' },
    description: {
      es: 'En KENDUIT administré servidores Linux con varios proveedores, entre ellos AWS y GoDaddy, y automaticé despliegues con GitHub Actions. En Urbania usé AWS y DigitalOcean para despliegues e integré Google Cloud y Workspace para manejar archivos.',
      en: 'At KENDUIT I administered Linux servers across several providers, including AWS and GoDaddy, and automated deployments with GitHub Actions. At Urbania I used AWS and DigitalOcean for deployments and integrated Google Cloud and Workspace for file management.',
    },
    projectIds: ['kenduit-platform', 'urbaniaplaneacion-saas'],
    experienceIds: ['kenduit', 'urbaniaplaneacion'],
  },
  production: {
    title: { es: 'Trabajo para empresas y clientes', en: 'Work for companies and clients' },
    description: {
      es: 'En KENDUIT me encargué de gran parte de la lógica de compra en Laravel y desarrollé plugins para WordPress. En Urbania construí el sistema de expedientes, presupuestos y cronogramas desde cero.',
      en: 'At KENDUIT I owned much of the purchase logic in Laravel and built WordPress plugins. At Urbania I built the system for files, budgets and schedules from scratch.',
    },
    projectIds: ['kenduit-platform', 'urbaniaplaneacion-saas'],
    experienceIds: ['kenduit', 'urbaniaplaneacion'],
  },
  english: {
    title: { es: 'Trabajo en inglés con clientes internacionales', en: 'Working in English with international clients' },
    description: {
      es: 'Sí. En KENDUIT he trabajado a distancia y en inglés con clientes internacionales. También me he comunicado en inglés y español en proyectos freelance.',
      en: 'Yes. At KENDUIT I’ve worked remotely in English with international clients. I’ve also communicated in both English and Spanish on freelance projects.',
    },
    projectIds: ['kenduit-platform'],
    experienceIds: ['kenduit', 'fiverr'],
  },
}

export const profilePrompts = {
  es: ['¿Qué tecnologías usas más?', '¿Hay alguna herramienta que te guste especialmente?', '¿Qué has hecho con IA?', '¿Cuál es tu mejor proyecto?'],
  en: ['What technologies do you use most?', 'Are there any tools you particularly enjoy using?', 'What have you built with AI?', 'What’s your best project?'],
}
