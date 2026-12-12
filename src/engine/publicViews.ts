import { education } from '../data/portfolioData.ts'
import type { ModelAction } from './modelCorpus'

export const publicViews: { action: ModelAction; subject: string[]; request: string[]; explicit?: boolean; semanticFallback?: boolean }[] = [
  {
    action: { kind: 'profile', question: 'usage' },
    explicit: true,
    semanticFallback: true,
    subject: ['programar', 'tecnología', 'herramientas', 'lenguajes', 'stack', 'programming', 'coding', 'tools', 'tooling', 'language', 'languages', 'programming languages', 'technologies', 'code', 'shipping a feature', 'building a feature'],
    request: ['usa a diario', 'usas regularmente', 'más seguido', 'normalmente', 'normal', 'todos los días', 'semana cualquiera', 'semana tras semana', 'week of your commits', 'mes típico', 'a cada rato', 'cada semana', 'todas las semanas', 'semana habitual', 'mayor parte', 'buena parte', 'jornada típica', 'suelen aparecer', 'más probable', 'most likely', 'most frequently', 'use the most', 'everyday', 'usually', 'day to day', 'regularly', 'ordinary', 'typical day', 'workdays', 'see the most', 'keep turning up', 'tends to be', 'usually reach for', 'daily work', 'come up most', 'keep coming up', 'crop up repeatedly'],
  },
  {
    action: { kind: 'profile', question: 'favorites' },
    explicit: true,
    subject: ['tecnología', 'herramientas', 'lenguajes', 'lenguaje', 'stack', 'toolkit', 'tools', 'language', 'technologies', 'weekend build', 'personal coding project', 'proyecto personal de código'],
    request: ['por gusto', 'puro gusto', 'por diversión', 'te gusta', 'te gustan', 'disfrutas', 'preferirías', 'favoritas', 'favoritos', 'daría gusto', 'enjoy', 'for the fun', 'just for fun', 'your favorite', 'you like most', 'by choice', 'project doesn’t require them'],
  },
  {
    action: { kind: 'profile', question: 'strength' },
    explicit: true,
    subject: ['tecnología', 'technologies', 'skill', 'stack', 'herramienta', 'tool', 'language', 'programming language', 'lenguaje', 'software', 'technical area', 'especialidad técnica', 'área técnica', 'work without supervision', 'work without much guidance', 'cuál es la que', 'which one'],
    request: ['mejor se te da', 'te sientes más seguro', 'tu punto fuerte', 'tu fuerte', 'te defenderías', 'la que más dominas', 'mejor dominas', 'domines', 'máximo dominio', 'preguntarte a fondo', 'entrar a fondo', 'más soltura', 'más confianza', 'más seguridad', 'your strength', 'most confident', 'most qualified', 'ready to use', 'te sentirías más preparado', 'with the least help', 'sin mucha ayuda', 'sin pedir apoyo', 'sin ayuda técnica', 'based on experience', 'strong suit', 'back yourself', 'trust yourself', 'interview you on', 'technical deep dive', 'dig into your expertise', 'entrevista técnica a fondo', 'without much guidance', 'full ownership', 'take ownership', 'mentor someone', 'mentor another developer', 'teach another engineer', 'full responsibility for', 'lead without help', 'por tu cuenta', 'autonomía'],
  },
  {
    action: { kind: 'section', module: 'skills' },
    explicit: true,
    subject: ['stack', 'toolbox', 'toolkit', 'herramientas', 'tecnologías', 'technical skills', 'tools and languages', 'skills'],
    request: ['lista completa', 'abre la lista', 'inventario', 'catálogo', 'recorrer', 'browse', 'whole stack', 'all your tools', 'apartado', 'section', 'tool list', 'index', 'directory', 'en un solo sitio', 'lista de', 'what’s in your', 'do you know', 'conoces'],
  },
  {
    action: { kind: 'section', module: 'experience', careerEntry: 'education' },
    explicit: true,
    subject: [education.degree.es, education.degree.en, education.institution, 'estudiaste', 'estudias', 'cursaste', 'universidad', 'carrera', 'formación académica', 'especialidad académica', 'ingeniería que cursaste', 'academic background', 'academic field', 'college', 'university', 'degree', 'higher education', 'formal education', 'your major', 'you major', 'escuela', 'school'],
    request: ['dónde', 'where did you study', 'which school', 'qué carrera', 'en qué', 'qué estudiaste', 'cuál es tu', 'where did you', 'what did you study', 'which university', 'qué grado cursaste', 'nombre de la titulación', 'el nombre de', 'did you pursue', 'did you attend', 'what is your', 'what was', 'what did', 'did you go to'],
  },
  {
    action: { kind: 'section', module: 'experience' },
    explicit: true,
    subject: ['empleos', 'puestos', 'roles', 'jobs', 'historial laboral', 'employment record', 'employment history', 'empleadores', 'employers', 'worked before', 'been employed'],
    request: ['revisar', 'list of', 'has ocupado', 'recorrer', 'trayectoria', 'where you worked', 'where have you', 'you held', 'your past jobs', 'work history', 'been employed', 'chronology', 'cronología', 'timeline', 'fechas', 'role dates'],
  },
  {
    action: { kind: 'topic', topic: 'ai' },
    explicit: true,
    subject: ['IA', 'AI', 'aplicación de IA', 'app con IA', 'application with AI', 'usan un modelo', 'integran un modelo', 'usan modelos', 'aplicaciones de IA', 'proyectos de IA', 'language models', 'use a model', 'integrate a model'],
    request: ['cuáles de tus proyectos', 'en qué proyectos', 'qué has hecho', 'cuéntame de', 'tu experiencia', 'which projects', 'what did you build', 'what did you make', 'your work'],
  },
  {
    action: { kind: 'section', module: 'projects' },
    explicit: true,
    subject: ['catálogo completo', 'catálogo entero', 'todos los casos', 'todos los proyectos', 'all the cases', 'all cases', 'all projects', 'full catalog', 'full list of case studies', 'entire catalog', 'complete project catalog', 'lista entera de trabajos', 'colección de trabajos', 'complete work sample list'],
    request: ['yo elijo', 'yo escojo', 'elijo cuál', 'hojear', 'recorrer', 'abrir', 'i can pick', 'i’ll pick', 'i will pick', 'browse', 'look through', 'open', 'reopen', 'bring up', 'show'],
  },
  {
    action: { kind: 'section', module: 'projects' },
    subject: ['proyectos', 'casos', 'caso', 'trabajo', 'work samples', 'work selection', 'case studies', 'case'],
    request: ['full selection', 'complete collection', 'list of all', 'open all', 'browse the catalogue', 'catálogo', 'lista', 'toda la lista', 'por decidir', 'all work samples', 'todavía no sé', 'aún no he elegido', 'aún no tengo', 'haven’t picked', 'elegir yo', 'choose what to open'],
  },
  {
    action: { kind: 'section', module: 'search' },
    subject: ['mapa', 'map', 'nodos', 'nodes', 'grafo', 'graph', 'network of tools', 'network of the tools', 'network of your cases', 'network of cases'],
    request: ['enlaces', 'connections', 'conexiones', 'links', 'explorar', 'discover', 'conecta', 'click around', 'projects that use', 'proyectos que usan'],
  },
  {
    action: { kind: 'section', module: 'architecture' },
    explicit: true,
    subject: ['índice de pruebas', 'engineering demos', 'lista de experimentos', 'lista de demos', 'list of experiments', 'experiment catalog', 'available demos'],
    request: ['cuál ejecutar', 'decidir cuál', 'escoger una', 'elegir una', 'pick which one', 'where are', 'choose which one', 'choose a demo', 'see what I can run'],
  },
  {
    action: { kind: 'section', module: 'architecture' },
    subject: ['esta página', 'este sitio', 'this website', 'this site', 'this portfolio', 'el portafolio', 'la consola', 'sección de experimentos', 'experiment section'],
    request: ['cómo decide', 'cómo funciona', 'arquitectura', 'architecture', 'mecanismo', 'por dentro', 'internals', 'under the hood', 'navigation', 'internamente', 'how it decides', 'qué opciones hay', 'choose an experiment'],
  },
  {
    action: { kind: 'topic', topic: 'backend' },
    explicit: true,
    subject: ['reglas del negocio', 'business logic', 'server side', 'lado servidor', 'servidor', 'endpoints', 'handle requests', 'process requests', 'process client requests', 'servicios que procesan los datos', 'receive requests from the client', 'datos que llegan desde la interfaz', 'after it leaves the browser', 'recibe y procesa las peticiones', 'usuario envía datos', 'validan las solicitudes', 'takes input from the client', 'user submits data', 'behind the app', 'procesar peticiones', 'recibe las solicitudes'],
    request: ['qué hiciste', 'qué construiste', 'qué has hecho', 'implementaste', 'en qué casos', 'which work sample', 'look through work samples', 'browse examples of your work', 'you handled', 'what did you build', 'has trabajado', 'trabajo', 'lo que hiciste', 'where you built', 'the work you did', 'your work', 'what have you built', 'worked on', 'has construido'],
  },
  {
    action: { kind: 'topic', topic: 'frontend' },
    explicit: true,
    semanticFallback: true,
    subject: ['frontend', 'front end', 'front-end screens', 'client-facing screens', 'interfaz web', 'componentes de interfaz', 'interfaz de usuario', 'diseño funcional de la interfaz', 'user-facing screens', 'user-facing side', 'controles que usa la gente', 'que ven los usuarios', 'user interfaces', 'pantallas', 'pantalla', 'navegador', 'browser interface', 'UI', 'screen', 'formularios', 'user interactions', 'clicked on', 'click on', 'interact with', 'interfaces', 'the parts the user actually sees', 'usa directamente la gente', 'intended for end users'],
    request: ['qué haces', 'qué hiciste', 'hayas armado', 'qué construiste', 'que construiste', 'qué has hecho', 'what did you build', 'que tú hiciste', 'has programado', 'contribuciones tuyas', 'qué hiciste', 'trabajos hiciste', 'has construido tú', 'something you made', 'el trabajo que hiciste', 'work have you done', 'you put together', 'your work', 'that you built', 'salió de tus manos', 'hiciste personalmente', 'trabajo tuyo', 'you created', 'where you created', 'did you implement', 'personally implement', 'programaste tú'],
  },
  {
    action: { kind: 'topic', topic: 'cloud' },
    subject: ['despliegue', 'deploy', 'deployment', 'deployed', 'keep it running', 'production servers', 'hosted', 'desplegar', 'dejar la app funcionando', 'get it running', 'subir el código', 'deployments', 'after release', 'software available', 'mantener disponible', 'servicios en línea', 'mantenerlos disponibles', 'mantener aplicaciones', 'manteniendo aplicaciones', 'publicar aplicaciones', 'operando en el servidor', 'keeping an app available', 'run an application on infrastructure'],
    request: ['qué hiciste', 'qué aportaste', 'qué te tocaba', 'qué te tocó hacer', 'part of your work', 'what did you do', 'what work did you do', 'cómo hiciste', 'what have you done', 'has trabajado', 'how did you', 'responsible for', 'your experience', 'tu experiencia', 'qué experiencia tienes', 'lo que hiciste'],
  },
  {
    action: { kind: 'restore' },
    explicit: true,
    subject: ['vista del portafolio', 'diseño original', 'orden inicial', 'vista inicial', 'distribución', 'portfolio view', 'original arrangement', 'original layout', 'layout changes', 'starting layout'],
    request: ['deshaz', 'restaura', 'quita los cambios', 'regresa', 'regresar', 'volver', 'vuelve', 'reset', 'undo', 'restore', 'return', 'put back', 'clear changes'],
  },
  {
    action: { kind: 'project', id: 'portfolio-intent-driven' },
    explicit: true,
    subject: ['esta web', 'este sitio', 'esta página', 'this website', 'this portfolio', 'portafolio que estoy viendo', 'portafolio en el que estoy', 'sitio en el que estamos', 'the portfolio i’m looking at', 'este portafolio', 'propio portafolio', 'este mismo sitio', 'the portfolio itself', 'the site i’m browsing', 'this site', 'the page we are on', 'the site we are on', 'sitio donde estoy', 'la web que estoy usando', 'página donde estoy', 'página en la que estoy', 'la página que estoy viendo ahora', 'la página que estoy viendo', 'página que tengo abierta', 'página que está abierta'],
    request: ['como proyecto', 'como caso', 'project view', 'as a project', 'como trabajo', 'its own project', 'its write-up', 'a la ficha', 'la ficha', 'una ficha', 'el caso donde explicas', 'leer el caso', 'documenta cómo construiste', 'documentas la construcción', 'explain the implementation', 'case study', 'caso de estudio', 'casos de estudio', 'los demás proyectos', 'su ficha', 'ficha de trabajo', 'project page', 'donde cuentas cómo hiciste', 'cuentas cómo hiciste'],
  },
  {
    action: { kind: 'project', id: 'urbaniaplaneacion-saas' },
    subject: ['planificación urbana', 'expedientes administrativos', 'planning paperwork', 'planning documents', 'planning applications', 'urban planning', 'trámites urbanísticos', 'saas de trámites', 'permit workflow'],
    request: ['show me the', 'look at the', 'abre el', 'enséñame el', 'product you built', 'the project', 'llévame al', 'quiero el caso', 'ficha técnica'],
  },
  {
    action: { kind: 'project', id: 'ai-legal-research' },
    subject: ['normativa', 'documentos legales', 'textos jurídicos', 'proyecto jurídico', 'legal texts', 'legal research project', 'regulatory sources', 'legal documents', 'legal lookup', 'legal assistant', 'asistente jurídico'],
    request: ['prototipo', 'modelo local', 'contexto del modelo', 'model context', 'local language model', 'local model', 'side project', 'the case study', 'el caso'],
  },
  {
    action: { kind: 'profile', question: 'featuredProject' },
    explicit: true,
    subject: ['caso', 'trabajo', 'proyecto', 'case', 'project', 'work', 'work sample', 'muestra de tu trabajo', 'trabajos', 'projects', 'casos', 'un ejemplo', 'an example', 'interview panel', 'an interviewer', 'panel de entrevista', 'una ficha', 'una sola ficha', 'capable of building', 'what you can build'],
    request: ['por dónde empiezo', 'sugieres empezar', 'tu mejor caso', 'empezar por', 'empezamos', 'recommend one', 'recommend i start with', 'recomiéndame uno', 'un solo enlace', 'una sola muestra', 'one example to send', 'solo una ficha', 'solo puedo llevar', 'cuál recomiendas', 'cuál recomendarías', 'qué caso le recomendarías', 'read first', 'con qué caso me quedo', 'only one link', 'a single case', 'one case', 'pick one', 'pick the one', 'elige uno', 'one project', 'the one case', 'the one project', 'mejor te represente', 'más representativo', 'best represents you', 'uno nada más', 'un único ejemplo', 'single example', 'one piece', 'single piece', 'llevar a la reunión', 'suggest the one thing', 'one thing here', 'cuál vale más la pena', 'cuál abrirías', 'un solo caso', 'best example of your work', 'best shows what you can do', 'best shows your abilities'],
  },
  {
    action: { kind: 'profile', question: 'challenge' },
    subject: ['proyecto', 'trabajo', 'implementación', 'solución', 'work', 'project', 'solution', 'implementation', 'performance', 'rendimiento'],
    request: ['primer enfoque falló', 'primer enfoque', 'reto técnico', 'obstáculo', 'te exigió insistir', 'hardest to build', 'toughest to solve', 'required a different approach', 'nontrivial problem', 'first approach failed', 'try a different approach', 'revisit the original design', 'rethink the design', 'cambiar de enfoque'],
  },
  {
    action: { kind: 'technology', name: 'RAG' },
    explicit: true,
    subject: ['retrieve passages', 'supporting passages', 'recuperar fragmentos', 'recuperar fuentes', 'recuperan documentos', 'recuperación de documentos', 'buscan texto en un corpus', 'passages from a document collection', 'evidencia de documentos', 'retrieve documents', 'consultar fragmentos', 'fragmentos externos', 'look up evidence', 'buscar evidencia'],
    request: ['filter', 'filter to', 'only', 'keep only', 'filtra', 'solo', 'una lista', 'quiero únicamente', 'quédate con los casos', 'déjame los trabajos', 'narrow the list'],
  },
  {
    action: { kind: 'technology', name: 'RAG' },
    explicit: true,
    subject: ['consulta una base de documentos', 'query a document store', 'search a document collection'],
    request: ['generar las respuestas', 'generar una respuesta', 'generate answers', 'ground the answer'],
  },
  {
    action: { kind: 'rank', scope: 'production' },
    subject: ['production cases', 'producción', 'casos comerciales', 'client-facing', 'shipped to customers', 'clientes reales', 'client work', 'para empresas'],
    request: ['filter', 'only', 'hide the rest', 'keep in view', 'filtra', 'solo', 'deja solo', 'oculta los demás', 'priorizar', 'priorizado', 'prioritize'],
  },
  {
    action: { kind: 'profile', question: 'production' },
    explicit: true,
    subject: ['uso real', 'personas que lo usaron', 'gente que sí lo usó', 'used by real people', 'people actually used', 'people used in practice'],
    request: ['qué construiste', 'qué has hecho', 'qué implementaste', 'qué entregaste', 'what did you build', 'what have you built', 'what did you ship', 'show me what you built'],
  },
  {
    action: { kind: 'profile', question: 'production' },
    semanticFallback: true,
    subject: ['clientes reales', 'clientes de pago', 'actual customers', 'client work', 'paying customers', 'clients’ hands', 'manos de clientes', 'clients have actually depended on', 'used by clients', 'outside school', 'outside your team', 'aplicación que usaban clientes', 'product used by customers', 'outside a classroom', 'fuera de la escuela', 'en un entorno real', 'gente ajena al equipo', 'usuarios externos', 'depended on your work', 'people who relied on it'],
    request: ['trabajo', 'trabajaste', 'usado', 'entregaste', 'work', 'built', 'examples', 'have you delivered', 'what you shipped', 'you contributed', 'your own contributions', 'tu aporte', 'a tu cargo', 'you personally made', 'tus aportes', 'personally ship', 'shipped yourself', 'qué parte de tu trabajo', 'se usó', 'lo usó gente'],
  },
]
