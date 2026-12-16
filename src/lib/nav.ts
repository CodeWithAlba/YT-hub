/** Navegar sin apilar historial: así deslizar desde el borde no "vuelve atrás" */
export function navigate(hash: string) {
  history.replaceState(null, '', `#${hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  window.scrollTo(0, 0)
}
export const openVideo = (id: string) => navigate(`video/${id}`)
