import { crearAgujero } from './agujeroNegro.js'

let agujero
onmessage = ({ data }) => {
  if (data.lienzo) agujero = crearAgujero(data.lienzo)
  if (data.medir) agujero.medir(...data.medir)
  if (data.corre === true) agujero.correr()
  if (data.corre === false) agujero.parar()
}
