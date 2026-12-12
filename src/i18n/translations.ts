export type Translations = {
  [key: string]: { en: string | string[]; es: string | string[] }
}

export const translations: Translations = {
  'nav.search': { en: 'Project map', es: 'Mapa de proyectos' },
  'case.ocuscan': {
    en: 'Research prototype with separate model pipelines for external eye and retinal images, and results organized by eye.',
    es: 'Prototipo de investigación con flujos de inferencia separados para imágenes externas y de fondo de ojo, y resultados organizados por ojo.',
  },
  'case.transfemoral-prosthesis': {
    en: 'Above-knee prosthesis project developed at Instituto Tecnológico de Cancún for InnovaTecNM 2024.',
    es: 'Proyecto de prótesis por encima de la rodilla desarrollado en el Instituto Tecnológico de Cancún para InnovaTecNM 2024.',
  },
  'case.robotic-arm': {
    en: 'Robotic arm designed for InnovaTecNM 2025. During the competition, the system used camera data to calculate how the arm should move to grasp different objects and avoid obstacles.',
    es: 'Brazo robótico diseñado para InnovaTecNM 2025. Durante el concurso, el sistema usaba la información de la cámara para calcular cómo mover el brazo, agarrar distintos objetos y evitar obstáculos.',
  },
  'projects.category.engineering': { en: 'Engineering', es: 'Ingeniería' },
  'case.urbaniaplaneacion-saas': {
    en: 'One workspace for files, budgets and schedules, with a local AI assistant that cites regulations.',
    es: 'Un espacio para expedientes, presupuestos y cronogramas, con un asistente local que cita reglamentos.',
  },
  'case.kenduit-platform': {
    en: 'E-commerce, booking flows and WordPress for an agency serving international clients.',
    es: 'Comercio electrónico, reservas y WordPress para una agencia con clientes internacionales.',
  },
  'case.ai-legal-research': {
    en: 'Prototype for research into Mexican regulations using llama.cpp, vector embeddings and RAG.',
    es: 'Prototipo de investigación sobre normativa mexicana con llama.cpp, embeddings vectoriales y RAG.',
  },
  'case.portfolio-intent-driven': {
    en: 'The console turns questions in English or Spanish into changes you can see, from filtering projects to opening a specific demo.',
    es: 'La consola convierte preguntas en español o inglés en cambios que puedes ver, desde filtrar proyectos hasta abrir una demo concreta.',
  },
  // Hero Section
  'hero.title': {
    en: 'Emmanuel Chan Cohuo',
    es: 'Emmanuel Chan Cohuo',
  },
  'hero.subtitle': {
    en: 'Full Stack Developer · 3+ years building SaaS, cloud infrastructure & AI-powered applications',
    es: 'Desarrollador Full Stack · 3+ años construyendo SaaS, infraestructura cloud y aplicaciones con IA',
  },
  'hero.searchPlaceholder': {
    en: 'What are you looking for?',
    es: '¿Qué estás buscando?',
  },
  'hero.searchExamples': {
    en: ['Looking for AI experience...', 'Show Python projects...', 'Cloud infrastructure...'],
    es: ['Buscando experiencia en IA...', 'Mostrar proyectos Python...', 'Infraestructura cloud...'],
  },
  'hero.cta.explore': {
    en: 'Explore',
    es: 'Explorar',
  },
  'hero.cta.contact': {
    en: 'Contact',
    es: 'Contacto',
  },
  'hero.status': {
    en: 'Available for opportunities',
    es: 'Disponible para oportunidades',
  },

  // Navigation
  'nav.experience': {
    en: 'Experience',
    es: 'Experiencia',
  },
  'nav.projects': {
    en: 'Projects',
    es: 'Proyectos',
  },
  'nav.skills': {
    en: 'Technologies',
    es: 'Tecnologías',
  },
  'nav.architecture': {
    en: 'How the console works',
    es: 'Cómo funciona la consola',
  },
  'nav.contact': {
    en: 'Contact',
    es: 'Contacto',
  },

  // Experience Section
  'experience.title': {
    en: 'Experience',
    es: 'Experiencia',
  },
  'experience.kenduit.role': {
    en: 'Full Stack Developer',
    es: 'Desarrollador Full Stack',
  },
  'experience.kenduit.description': {
    en: 'Full Stack development with JavaScript and Laravel for 20+ international companies. REST APIs, cloud infrastructure, and deployment automation.',
    es: 'Desarrollo Full Stack con JavaScript y Laravel para más de 20 empresas internacionales. APIs REST, infraestructura cloud y automatización de despliegues.',
  },
  'experience.urbaniaplaneacion.role': {
    en: 'Full Stack Developer (Dual Training Program)',
    es: 'Desarrollador Full Stack (Programa de Formación Dual)',
  },
  'experience.urbaniaplaneacion.description': {
    en: 'SaaS platform for administrative document management with AI assistants using llama.cpp and RAG.',
    es: 'Plataforma SaaS para gestión de documentos administrativos con asistentes de IA usando llama.cpp y RAG.',
  },
  'experience.fiverr.role': {
    en: 'Freelance Python Developer',
    es: 'Desarrollador Python freelance',
  },
  'experience.fiverr.description': {
    en: 'More than nine freelance projects, mostly in Python, with a 4.5/5 average rating. Data analysis, financial automation, web development and DevOps.',
    es: 'Más de nueve proyectos freelance, casi todos en Python, con una calificación media de 4.5/5. Análisis de datos, automatización financiera, desarrollo web y DevOps.',
  },

  // Projects Section
  'projects.title': {
    en: 'Projects',
    es: 'Proyectos',
  },
  'projects.viewProject': {
    en: 'View Project',
    es: 'Ver Proyecto',
  },
  'projects.subtitle': {
    en: 'A selection of projects I have built, from full-stack platforms to AI-powered tools.',
    es: 'Una selección de proyectos que he construido, desde plataformas full-stack hasta herramientas impulsadas por IA.',
  },
  'projects.expand': {
    en: 'Expand',
    es: 'Expandir',
  },
  'projects.collapse': {
    en: 'Collapse',
    es: 'Colapsar',
  },
  'projects.emptyState': {
    en: 'No projects in this category yet.',
    es: 'Aún no hay proyectos en esta categoría.',
  },
  'projects.filter.all': {
    en: 'All',
    es: 'Todos',
  },
  'projects.category.fullstack': {
    en: 'Full Stack',
    es: 'Full Stack',
  },
  'projects.category.backend': {
    en: 'Backend',
    es: 'Backend',
  },
  'projects.category.frontend': {
    en: 'Frontend',
    es: 'Frontend',
  },
  'projects.category.cloud': {
    en: 'Cloud',
    es: 'Cloud',
  },
  'projects.category.ai': {
    en: 'AI',
    es: 'IA',
  },

  // Skills Section
  'skills.title': {
    en: 'Skills',
    es: 'Habilidades',
  },
  'skills.categories.frontend': {
    en: 'Frontend',
    es: 'Frontend',
  },
  'skills.categories.backend': {
    en: 'Backend',
    es: 'Backend',
  },
  'skills.categories.cloud': {
    en: 'Cloud & Infrastructure',
    es: 'Cloud e Infraestructura',
  },
  'skills.categories.ai': {
    en: 'AI & Machine Learning',
    es: 'IA y Aprendizaje Automático',
  },
  'skills.categories.devops': {
    en: 'DevOps & Systems',
    es: 'DevOps y Sistemas',
  },
  'skills.categories.database': {
    en: 'Database',
    es: 'Base de Datos',
  },

  // Architecture Section
  'architecture.title': {
    en: 'How It Works',
    es: 'Cómo Funciona',
  },
  'architecture.subtitle': {
    en: 'The technical architecture behind the adaptive interface',
    es: 'La arquitectura técnica detrás de la interfaz dirigida por intención',
  },
  'architecture.pipeline.title': {
    en: 'Intent Processing Pipeline',
    es: 'Pipeline de Procesamiento de Intención',
  },
  'architecture.pipeline.steps.naturalLanguage': {
    en: 'Natural Language Input',
    es: 'Entrada de Lenguaje Natural',
  },
  'architecture.pipeline.steps.embeddings': {
    en: 'Local Embeddings',
    es: 'Embeddings Locales',
  },
  'architecture.pipeline.steps.intent': {
    en: 'Intent Mapping',
    es: 'Mapeo de Intención',
  },
  'architecture.pipeline.steps.state': {
    en: 'State Update',
    es: 'Actualización de Estado',
  },
  'architecture.pipeline.steps.ui': {
    en: 'UI Adaptation',
    es: 'Adaptación de UI',
  },
  'architecture.features.title': {
    en: 'Key Features',
    es: 'Características Clave',
  },
  'architecture.features.localProcessing': {
    en: 'All processing happens locally — no server calls, no API keys, complete privacy.',
    es: 'Todo el procesamiento ocurre localmente — sin llamadas al servidor, sin claves API, privacidad total.',
  },
  'architecture.features.dynamicUI': {
    en: 'The interface adapts in real-time to your interests through React state management.',
    es: 'La interfaz se adapta en tiempo real a tus intereses a través de gestión de estado React.',
  },
  'architecture.features.modularWorkflows': {
    en: 'New workflows can be added without changing the frontend code.',
    es: 'Nuevos workflows pueden agregarse sin cambiar el código frontend.',
  },
  'architecture.tech.title': {
    en: 'Technology Stack',
    es: 'Stack Tecnológico',
  },
  'architecture.tech.react': {
    en: 'React 19 + TypeScript',
    es: 'React 19 + TypeScript',
  },
  'architecture.tech.transformers': {
    en: '@xenova/transformers for local embeddings',
    es: '@xenova/transformers para embeddings locales',
  },
  'architecture.tech.state': {
    en: 'React Context + useReducer for global state',
    es: 'React Context + useReducer para estado global',
  },
  'architecture.tech.styling': {
    en: 'CSS Variables + CSS Modules for theming',
    es: 'CSS Variables + CSS Modules para tematización',
  },

  // Contact Section
  'contact.title': {
    en: 'Get in Touch',
    es: 'Contáctame',
  },
  'contact.email': {
    en: 'Email',
    es: 'Email',
  },
  'contact.linkedin': {
    en: 'LinkedIn',
    es: 'LinkedIn',
  },
  'contact.github': {
    en: 'GitHub',
    es: 'GitHub',
  },

}
