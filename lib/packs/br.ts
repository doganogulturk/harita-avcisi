import type { PlaceRow } from "./types";

/**
 * Brezilya paketi: 26 eyalet ve Federal Bölge. Kimlik eyalet kısaltmasıdır (UF, "sp"); kodlar modunda büyük harfle
 * ("SP"). Merkez eyalet başkentidir. Adlar üç dilde Portekizce (Federal Bölge dışında). Okyanustaki adalar (Fernando
 * de Noronha, Trindade) çizilmez. Harita: public/maps/br.svg (Natural Earth).
 */
export const BR_PLACES: PlaceRow[] = [
  { id: "ac", local: "Acre", seat: "Rio Branco" },
  { id: "al", local: "Alagoas", seat: "Maceió" },
  { id: "ap", local: "Amapá", seat: "Macapá" },
  { id: "am", local: "Amazonas", seat: "Manaus" },
  { id: "ba", local: "Bahia", seat: "Salvador" },
  { id: "ce", local: "Ceará", seat: "Fortaleza" },
  { id: "df", local: "Distrito Federal", en: "Federal District", tr: "Federal Bölge", seat: "Brasília" },
  { id: "es", local: "Espírito Santo", seat: "Vitória" },
  { id: "go", local: "Goiás", seat: "Goiânia" },
  { id: "ma", local: "Maranhão", seat: "São Luís" },
  { id: "mt", local: "Mato Grosso", seat: "Cuiabá" },
  { id: "ms", local: "Mato Grosso do Sul", seat: "Campo Grande" },
  { id: "mg", local: "Minas Gerais", seat: "Belo Horizonte" },
  { id: "pa", local: "Pará", seat: "Belém" },
  { id: "pb", local: "Paraíba", seat: "João Pessoa" },
  { id: "pr", local: "Paraná", seat: "Curitiba" },
  { id: "pe", local: "Pernambuco", seat: "Recife" },
  { id: "pi", local: "Piauí", seat: "Teresina" },
  { id: "rj", local: "Rio de Janeiro", seat: "Rio de Janeiro" },
  { id: "rn", local: "Rio Grande do Norte", seat: "Natal" },
  { id: "rs", local: "Rio Grande do Sul", seat: "Porto Alegre" },
  { id: "ro", local: "Rondônia", seat: "Porto Velho" },
  { id: "rr", local: "Roraima", seat: "Boa Vista" },
  { id: "sc", local: "Santa Catarina", seat: "Florianópolis" },
  { id: "sp", local: "São Paulo", seat: "São Paulo" },
  { id: "se", local: "Sergipe", seat: "Aracaju" },
  { id: "to", local: "Tocantins", seat: "Palmas" },
];
