import { useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

export default function Markdown({ children, className = '' }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(children || '', { breaks: true })), [children]);
  return <div className={`prose-lite ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
