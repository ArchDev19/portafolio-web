// Dirección de un archivo de public/. En GitHub Pages el sitio vive en /portafolio-web/, no en la raíz.
export const ruta = (archivo) => import.meta.env.BASE_URL + archivo
