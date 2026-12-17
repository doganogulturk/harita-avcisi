import type { Metadata } from "next";
import { StateScreen } from "../components/states/StateScreen";

export const metadata: Metadata = {
  title: "Eyaletler · Harita Avcısı",
  description: "ABD'nin 50 eyaletini haritadaki yerine yerleştir.",
};

export default function StatesPage() {
  return <StateScreen />;
}
