type Localized = { en: string; es: string }

export const contributionHighlight = (projectId: string) => `${projectId}-contribution`

export type WorkSampleId = 'checkout' | 'payment-confirmation' | 'booking' | 'deployment' | 'gallery'
export type ProjectHighlight = {
  id: string
  label: Localized
  sample?: WorkSampleId
}

type WorkSample = {
  id: WorkSampleId
  subjects: string[]
  title: Localized
  detail: Localized
  stack: string[]
  link?: string
}

export const projectEvidence: Record<string, { contribution: Localized; catalogSummary?: Localized; impact?: Localized; competitionRole?: Localized; samples?: WorkSample[]; highlight?: ProjectHighlight }> = {
  'robotic-arm': {
    competitionRole: { es: 'Diseñé el brazo y trabajé en conectar la visión con el movimiento de agarre.', en: 'I designed the arm and worked on connecting computer vision to grasping movements.' },
    contribution: {
      es: 'Diseñé el brazo robótico que presentamos en equipo. En el concurso, el prototipo convertía las detecciones de cámara en movimientos de agarre y de evasión de obstáculos. El código público muestra la etapa de visión: estima el centro y la orientación de un lápiz mediante un filtro HSV y sus contornos.',
      en: 'I designed the robotic arm our team presented. During the competition, the prototype used camera detections to calculate grasping and obstacle-avoidance movements. The public code shows the vision stage: an HSV filter and contour analysis estimate a pen’s center and orientation.',
    },
  },
  ocuscan: {
    competitionRole: { es: 'Escribí la mayor parte del software y conecté Flutter con tres modelos de visión.', en: 'I wrote most of the software and connected Flutter to three computer vision models.' },
    contribution: {
      en: 'I wrote most of our team’s software. I built the Flutter capture and reporting flow and the local FastAPI service. It routes external eye images to MAHILA and retinal images to RETFound, runs EyeCLIP as a separate signal, and groups results by eye.',
      es: 'Escribí la mayor parte del software del equipo. Construí el flujo de captura y reporte en Flutter y el servicio local en FastAPI. Según el tipo de imagen, ejecuta MAHILA para el ojo externo o RETFound para retina, añade una señal separada de EyeCLIP y agrupa los resultados por ojo.',
    },
  },
  'transfemoral-prosthesis': {
    competitionRole: { es: 'Desarrollé el prototipo con mi equipo y trabajé en la lectura de sensores y la simulación 3D.', en: 'I developed the prototype with my team and worked on sensor readings and the 3D simulation.' },
    contribution: {
      en: 'I worked on the instrumentation. Arduino estimated tilt with an MPU6050 and read a muscle signal. A Node.js bridge read the serial port and forwarded measurements to the browser over Socket.IO. I loaded the STL parts in Three.js to visualize the prosthesis moving.',
      es: 'Trabajé en la instrumentación: Arduino calculaba la inclinación con el MPU6050 y leía una señal muscular. Un puente en Node.js leía el puerto serie y enviaba las mediciones al navegador por Socket.IO. En Three.js cargué las piezas STL y visualicé el movimiento de la prótesis.',
    },
  },
  'urbaniaplaneacion-saas': {
    catalogSummary: { es: 'SaaS para cientos de proyectos', en: 'SaaS for hundreds of projects' },
    highlight: { id: 'urbi-retrieval', label: { es: 'Recorrer cómo Urbi cita una fuente', en: 'See how Urbi cites a source' } },
    contribution: {
      en: 'I built the system end to end. The team used to enter each line item and clause by hand in Excel. In the app, they select the procedures, start from a reusable catalog and template, and adjust the draft before exporting it. Django calculates totals, taxes and deposits. I also built Urbi, the local assistant that retrieves and cites regulations.',
      es: 'Construí el sistema de punta a punta. El equipo antes capturaba a mano en Excel cada concepto y cláusula. Ahora selecciona los trámites, parte de un catálogo y una plantilla reutilizables y ajusta el borrador antes de exportarlo. Django calcula importes, impuestos y anticipos. También desarrollé Urbi, el asistente local que consulta y cita reglamentos.',
    },
    impact: {
      en: 'The team went from scattered documents to tracking hundreds of projects in one place. Preparing budgets and schedules went from days to minutes.',
      es: 'El equipo pasó de tener documentos dispersos a dar seguimiento a cientos de proyectos en un solo lugar. Preparar presupuestos y cronogramas pasó de días a minutos.',
    },
  },
  'kenduit-platform': {
    catalogSummary: { es: 'Comercio electrónico en Laravel', en: 'E-commerce in Laravel' },
    highlight: { id: 'kenduit-platform-checkout', label: { es: 'Ver mi aporte al checkout de KENDUIT', en: 'See my work on KENDUIT checkout' }, sample: 'checkout' },
    contribution: {
      en: 'I built the cart and checkout from scratch and owned most of the e-commerce business logic in Laravel. In a separate payment flow, I integrated Stripe webhooks for server-side payment confirmation. I also built WordPress plugins and automated deployments with GitHub Actions.',
      es: 'Construí desde cero el carrito y el checkout y me encargué de la mayor parte de la lógica de comercio electrónico en Laravel. En otro flujo de pagos, integré webhooks de Stripe para confirmar los pagos desde el servidor. También desarrollé plugins para WordPress y automaticé despliegues con GitHub Actions.',
    },
    samples: [
      {
        id: 'checkout',
        subjects: ['checkout', 'carrito', 'purchase flow', 'purchasing flow', 'flujo de compra', 'proceso de compra', 'purchase process', 'paso de pagar'],
        title: { es: 'Carrito y checkout', en: 'Cart and checkout' },
        detail: {
          es: 'Implementé el carrito y la compra en Laravel. Al preparar la sesión de Stripe Checkout, enviaba cada artículo con su precio y cantidad.',
          en: 'I implemented the cart and purchase flow in Laravel. When creating a Stripe Checkout session, I passed each item with its price and quantity.',
        },
        stack: ['Laravel', 'PHP', 'Stripe'],
      },
      {
        id: 'payment-confirmation',
        subjects: ['webhook', 'webhooks', 'webhooks de Stripe', 'Stripe webhooks', 'confirmación de pagos', 'payment confirmation', 'reintento de pago', 'payment retry'],
        title: { es: 'Confirmación de pagos con webhooks', en: 'Payment confirmation with webhooks' },
        detail: {
          es: 'Integré webhooks de Stripe en otro flujo de la aplicación para que Laravel recibiera la confirmación del pago directamente de Stripe.',
          en: 'I integrated Stripe webhooks into a separate application flow so Laravel could receive payment confirmation directly from Stripe.',
        },
        stack: ['Laravel', 'Stripe'],
      },
      {
        id: 'booking',
        subjects: ['flujos de reserva', 'reservas', 'citas de clientes', 'booking flows', 'customer reservations', 'appointment booking'],
        title: { es: 'Reservas y búsqueda', en: 'Booking and search' },
        detail: {
          es: 'Implementé flujos de reserva y filtros de búsqueda en aplicaciones de la empresa.',
          en: 'I implemented booking flows and search filters in company applications.',
        },
        stack: ['JavaScript', 'Laravel'],
      },
      {
        id: 'deployment',
        subjects: ['despliegues', 'servidores Linux', 'deployments', 'Linux servers', 'pipeline de despliegue'],
        title: { es: 'Despliegues', en: 'Deployments' },
        detail: {
          es: 'Gestioné despliegues en producción con varios proveedores, entre ellos AWS y GoDaddy. Automaticé la publicación de cambios con GitHub Actions y administré los servidores Linux.',
          en: 'I handled production deployments across several providers, including AWS and GoDaddy. I automated releases with GitHub Actions and administered Linux servers.',
        },
        stack: ['GitHub Actions', 'Linux', 'AWS', 'GoDaddy'],
      },
      {
        id: 'gallery',
        subjects: ['V Hair Styling', 'galería del equipo', 'galería de perfiles', 'team profile gallery', 'staff gallery'],
        title: { es: 'Galería de V Hair Styling & Nails', en: 'V Hair Styling & Nails gallery' },
        detail: {
          es: 'Amplié la galería de los perfiles del equipo para mostrar fotos y videos de sus trabajos.',
          en: 'I extended the team profile gallery to display photos and videos of their work.',
        },
        stack: [],
        link: 'https://vhairnails.com/team-details?slug=vivian',
      },
    ],
  },
  'ai-legal-research': {
    highlight: { id: 'slot-cache', label: { es: 'Ver la medición de caché en CPU', en: 'See the CPU cache benchmark' } },
    contribution: {
      en: 'I prototyped a retrieval pipeline that supplies relevant regulatory text to a local model running through llama.cpp, with Docker for the environment.',
      es: 'Prototipé un flujo de recuperación que aporta texto normativo relevante a un modelo local ejecutado con llama.cpp, con Docker para el entorno.',
    },
  },
  'portfolio-intent-driven': {
    highlight: { id: 'portfolio-console', label: { es: 'Ver cómo construí esta consola', en: 'See how I built this console' } },
    contribution: {
      en: 'I built the retrieval engine and the planner that applies its results to the page. Embeddings run in a Web Worker, so the interface stays responsive while the console interprets a question.',
      es: 'Construí el motor de búsqueda y el planificador que aplica sus resultados a la página. Los embeddings se procesan en un Web Worker para que la interfaz siga respondiendo mientras la consola interpreta una pregunta.',
    },
  },
}
