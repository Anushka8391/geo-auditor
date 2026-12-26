import { getElementsByTagName, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';

export function parseHtml(source: string, options: { xml?: boolean } = {}) {
  const document = parseDocument(source, { xmlMode: options.xml ?? false });

  /** All elements whose tag is in `names`, in document order. */
  const elements = (...names: string[]) =>
    getElementsByTagName((name) => names.includes(name), document.children, true);

  /** The `content` of the first <meta> whose attribute matches, or ''. */
  const meta = (attribute: 'name' | 'property', value: string) =>
    elements('meta').find((element) => element.attribs[attribute] === value)?.attribs.content ?? '';

  return { elements, meta, text: textContent };
}
