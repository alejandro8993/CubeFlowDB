import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { canonical, type Meta } from "./seo";

const set = (selector: string, attr: string, value: string) => document.querySelector(selector)?.setAttribute(attr, value);

// Título, descripción y dirección canónica de la página que se está viendo (los mismos que la página
// generada para los buscadores, pero en el idioma elegido)
export function useMeta(meta: Meta | null) {
  const { pathname } = useLocation();
  const title = meta?.title;
  const description = meta?.description;
  useEffect(() => {
    if (!title || !description) return;
    const url = canonical(pathname);
    document.title = title;
    set('meta[name="description"]', "content", description);
    set('link[rel="canonical"]', "href", url);
    set('meta[property="og:url"]', "content", url);
    set('meta[property="og:title"]', "content", title);
    set('meta[property="og:description"]', "content", description);
    set('meta[name="twitter:title"]', "content", title);
    set('meta[name="twitter:description"]', "content", description);
  }, [title, description, pathname]);
}
