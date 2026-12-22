import sanitizeHtml from "sanitize-html";

/** Rich text is cleaned when it is saved, so stored HTML is always safe to render. */
export const cleanHtml = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: ["p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li", "blockquote", "hr", "img", "figure", "figcaption", "table", "thead", "tbody", "tr", "th", "td", "code"],
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt", "title", "width", "height", "loading"], th: ["colspan", "rowspan"], td: ["colspan", "rowspan"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, ...(attribs.target === "_blank" ? { rel: "noopener noreferrer" } : {}) } }),
    },
  });
