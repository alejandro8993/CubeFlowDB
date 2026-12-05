// Datos de contacto de la web
export const SUPPORT_EMAIL = "support.cubeflowdb@gmail.com";
// El formulario de contacto se envía con FormSubmit, que lo reenvía a SUPPORT_EMAIL. La primera vez
// llega a ese correo un mensaje de activación que hay que confirmar.
export const CONTACT_ENDPOINT = `https://formsubmit.co/ajax/${SUPPORT_EMAIL}`;
export const LEGAL_UPDATED = { es: "5 de diciembre de 2026", en: "December 5, 2026" };

// Redes sociales (enlaces al final de la página principal)
export const SOCIAL = [
  { id: "instagram", name: "Instagram", url: "https://www.instagram.com/cubeflowdb" },
  { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/@cubeflowdb" },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com/@cubeflowdb" },
] as const;
