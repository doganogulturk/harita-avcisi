import type { Metadata } from "next";
import { Suspense } from "react";
import { RegionScreenFromQuery } from "../components/states/RegionScreen";

export const metadata: Metadata = {
  title: "Haritayı tamamla · Harita Avcısı",
  description: "Bir ülkenin eyaletlerini, illerini ya da prefektörlüklerini haritadaki yerine yerleştir.",
};

// Ülke adresin parçası değil sorgu dizgisi (/bolgeler?ulke=fr): site statik dışa aktarılıyor, dinamik rota yok (duello gibi).
export default function RegionsPage() {
  return (
    <Suspense>
      <RegionScreenFromQuery />
    </Suspense>
  );
}
