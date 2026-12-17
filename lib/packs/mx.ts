import type { PlaceRow } from "./types";

/**
 * Meksika paketi: 31 eyalet ve Mexico City (Ciudad de México). Kimlik ISO 3166-2 kodudur ("jal", "cmx"). Merkez eyalet
 * başkentidir (Mexico City'nin kendisi). Halkın bildiği bir eyalet kodu olmadığı için kodlar modu yok. Revillagigedo ve
 * Guadalupe adaları çizilmez. Harita: public/maps/mx.svg (Natural Earth).
 */
export const MX_PLACES: PlaceRow[] = [
  { id: "agu", local: "Aguascalientes", seat: "Aguascalientes" },
  { id: "bcn", local: "Baja California", seat: "Mexicali" },
  { id: "bcs", local: "Baja California Sur", seat: "La Paz" },
  { id: "cam", local: "Campeche", seat: "Campeche" },
  { id: "chp", local: "Chiapas", seat: "Tuxtla Gutiérrez" },
  { id: "chh", local: "Chihuahua", seat: "Chihuahua" },
  { id: "coa", local: "Coahuila", seat: "Saltillo" },
  { id: "col", local: "Colima", seat: "Colima" },
  { id: "cmx", local: "Ciudad de México", en: "Mexico City", tr: "Meksiko", seat: { local: "Ciudad de México", en: "Mexico City", tr: "Meksiko" } },
  { id: "dur", local: "Durango", seat: "Durango" },
  { id: "gua", local: "Guanajuato", seat: "Guanajuato" },
  { id: "gro", local: "Guerrero", seat: "Chilpancingo" },
  { id: "hid", local: "Hidalgo", seat: "Pachuca" },
  { id: "jal", local: "Jalisco", seat: "Guadalajara" },
  { id: "mex", local: "Estado de México", en: "State of Mexico", tr: "México Eyaleti", seat: "Toluca" },
  { id: "mic", local: "Michoacán", seat: "Morelia" },
  { id: "mor", local: "Morelos", seat: "Cuernavaca" },
  { id: "nay", local: "Nayarit", seat: "Tepic" },
  { id: "nle", local: "Nuevo León", seat: "Monterrey" },
  { id: "oax", local: "Oaxaca", seat: "Oaxaca" },
  { id: "pue", local: "Puebla", seat: "Puebla" },
  { id: "que", local: "Querétaro", seat: "Querétaro" },
  { id: "roo", local: "Quintana Roo", seat: "Chetumal" },
  { id: "slp", local: "San Luis Potosí", seat: "San Luis Potosí" },
  { id: "sin", local: "Sinaloa", seat: "Culiacán" },
  { id: "son", local: "Sonora", seat: "Hermosillo" },
  { id: "tab", local: "Tabasco", seat: "Villahermosa" },
  { id: "tam", local: "Tamaulipas", seat: "Ciudad Victoria" },
  { id: "tla", local: "Tlaxcala", seat: "Tlaxcala" },
  { id: "ver", local: "Veracruz", seat: "Xalapa" },
  { id: "yuc", local: "Yucatán", seat: "Mérida" },
  { id: "zac", local: "Zacatecas", seat: "Zacatecas" },
];
