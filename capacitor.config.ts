import type { CapacitorConfig } from "@capacitor/cli";

// appId mağazaya ilk yüklemeden sonra değiştirilemez; alan adına (haritaavcisi.com) göre seçildi.
const config: CapacitorConfig = {
  appId: "com.haritaavcisi.app",
  appName: "Harita Avcısı",
  // next build'in statik çıktısı; uygulama bu dosyaları cihazın içinden sunar.
  webDir: "out",
  // Sayfa yüklenene kadar WebView'in zemini; açılış ekranından (deniz rengi) sonra bembeyaz bir an görünmesin.
  backgroundColor: "#0b3a5b",
};

export default config;
