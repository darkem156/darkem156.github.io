// These patterns describe the scope of a clause. Action selection still uses
// embeddings over the text visitors want the console to act on.
const leadingReplacement = /^(?:en lugar de|en vez de|instead of|rather than)\s+[^,]+,\s*/iu
const followingReplacement = /\s+(?:en lugar de|en vez de|instead of|rather than)\s+/iu
const trailingException = /(?:,\s*|\s+)(?:sin\s+(?:mostrar|mencionar|incluir|llevarme|abrir|comparar|ponerlos|enseñar|revelar)|aunque no\b|y deja cerrad[oa]|no me dejes|pero no (?:abras|muestres|incluyas)|without\s+(?:showing|opening|including|mentioning|revealing)|but (?:don['’]t|do not))\b/iu
const deferredClause = /^(?:\s*(?:si|if)\b.*(?:después|luego|later)|\s*(?:voy a|i['’]ll|i can)\b.*(?:luego|después|later|before i ask)|\s*(?:let['’]s|we can)\s+skip\b)/iu
const deferredReading = /\b(?:(?:lo|la|los|las)\s+(?:leo|reviso|veo|miro)\s+(?:luego|después|en otro momento)|(?:i['’]ll|i will)\s+(?:read|review|look at|check)\s+.+?\s+(?:later|another time))$/iu
const visitorChoice = /,\s*(?:prefiero (?:elegir|escoger|seleccionar) (?:yo|por mi cuenta)|(?:i['’]ll|i want to) (?:choose|pick) .+ myself)\b/iu
const excludedClause = /^(?:\s*(?:no hace falta|deja fuera|deja cerrad[oa]|no me dejes|no me muestres|no abras|no filtres|keep .+ closed|leave .+ (?:closed|aside)|don['’]t (?:open|show|filter|include|compare|put)|do not (?:open|show|filter|include|compare|put)|there['’]s no need to)\b)/iu

const isDeferred = (clause: string) => deferredClause.test(clause) || deferredReading.test(clause)

export function focusQuery(query: string) {
  const clauses = query.split(/[.!?;]+(?=\s|$)|(?<=[\p{L}\p{N}])\.(?=\p{Lu}\p{Ll})/u).map(clause => clause.trim()).filter(Boolean)
  const focused = clauses.flatMap(clause => {
    let affirmative = clause.replace(leadingReplacement, '')
    const later = affirmative.search(/,?\s+(?:and|y)\s+(?=(?:i['’]ll|i will|voy a)\s)/iu)
    if (later !== -1 && isDeferred(affirmative.slice(later).replace(/^,?\s*(?:and|y)\s+/iu, ''))) affirmative = affirmative.slice(0, later)
    if (isDeferred(affirmative)) return []
    if (excludedClause.test(affirmative)) {
      const separator = affirmative.indexOf(',')
      if (separator < 0) return []
      affirmative = affirmative.slice(separator + 1).trim()
      if (excludedClause.test(affirmative)) return []
    }
    if (/^(?:i['’]d|i would) rather\b/iu.test(affirmative)) {
      affirmative = affirmative.split(/\s+than\s+/iu, 1)[0]
    }
    return [affirmative.split(followingReplacement, 1)[0].split(trailingException, 1)[0].split(visitorChoice, 1)[0].replace(/[,\s]+$/, '')]
  }).filter(Boolean)
  if (!focused.length && clauses.some(clause => excludedClause.test(clause) || isDeferred(clause))) return null
  return focused.length !== clauses.length || focused.some((clause, index) => clause !== clauses[index])
    ? focused.join('. ') || query : query
}
