<div align="center">

# ConfigCanvas

**JSON, JSONC, YAML ve TOML için yerel odaklı (local-first) görsel yapılandırma düzenleyici**

Karmaşık yapılandırma dosyalarını sade bir **Form Görünümü**, **n8n tarzı etkileşimli Node Canvas (Düğüm Grafiği)** veya canlı **CodeMirror 6** editörü ile düzenleyin — anlık çift yönlü senkronizasyon, birleşik geri al/yinele, JSON Schema doğrulaması ve satır/yapısal fark karşılaştırması (diff) ile birlikte.

[Canlı Demo](https://nsrht.github.io/config-canvas/) · [English README (README.md)](./README.md)

[![GitHub Pages Dağıtımı](https://github.com/nsrht/config-canvas/actions/workflows/deploy.yml/badge.svg)](https://github.com/nsrht/config-canvas/actions/workflows/deploy.yml)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Lisans: MIT](https://img.shields.io/badge/License-MIT-green.svg)](#lisans)

<br />

![ConfigCanvas — Node Canvas Modu (Açık Tema)](docs/screenshots/node-canvas-light.png)

</div>

---

## Ekran Görüntüleri

### n8n Tarzı Node Canvas ve Koyu Tema (Çoklu Format — YAML)

İç içe geçmiş yapılandırmaları birbirine bağlı kartlar olarak görsel biçimde inceleyin ve düzenleyin. Kart içi değer düzenleme, sürükle-bırak yeni Object/Array düğümü oluşturma, portlar arası sürükleyerek dal taşıma (döngü korumalı), dal daraltma/genişletme, MiniMap gezintisi ve **JSON**, **JSONC**, **YAML**, **TOML** arasında canlı format dönüşümü desteklenir.

![ConfigCanvas — Koyu Tema Node Canvas ve YAML](docs/screenshots/node-canvas-dark-yaml.png)

### Yapılandırılmış Form Modu ve JSON Schema Desteği

Ağaç yapısında klasik form görünümünü mü tercih ediyorsunuz? İstediğiniz an **Form Modu**na geçerek satır içi alan düzenleme, anahtar yeniden adlandırma, her düğümde tip değiştirme, şema açıklamaları ve `enum` açılır listeleri, akıllı dizi öğesi şablonu, JSONPath kopyalama ve anlık arama özelliklerini kullanabilirsiniz.

![ConfigCanvas — Bölünmüş JSON Editörlü Form Modu](docs/screenshots/form-mode.png)

### Satır ve Yapısal Fark Karşılaştırması (Line & Structural Diff)

Yaptığınız tüm değişiklikleri ilk yüklenen dosya ile karşılaştırın: satır numaralı **Line Diff** (isteğe bağlı biçimlendirme yok sayma ve anahtar sıralama) veya anlamsal `ADDED` / `REMOVED` / `CHANGED` JSONPath özeti sunan **Structural Diff** görünümleri arasında geçiş yapın.

| Satır Farkı (Line Diff) | Yapısal Fark (Structural Diff) |
| :---: | :---: |
| ![Satır Fark Görünümü](docs/screenshots/diff-line.png) | ![Yapısal Fark Görünümü](docs/screenshots/diff-structural.png) |

---

## Özellikler

- **%100 Yerel Odaklı (Local-First)**: Tüm ayrıştırma, doğrulama, graf yerleşimi ve fark hesaplamaları doğrudan tarayıcınızda gerçekleşir. Hiçbir veri sunucuya yüklenmez.
- **Çift Görsel Mod (Kullanıcı Seçimli)**:
  - **Node Canvas Modu (n8n tarzı)**: React Flow ve Dagre destekli etkileşimli düğüm-bağlantı grafiği. Kart içi skaler düzenleme, paletten yeni Object/Array düğümü sürükleyip bırakma, portlar arası bağlantıyla dal taşıma (döngü önleme ile), dalları daraltma/genişletme, pan/zoom/minimap ve tek tıkla otomatik yerleşim (**Layout**).
  - **Normal Form Modu**: Satır içi alan ekleme, anahtar adı değiştirme, her düğümde tip dönüştürme, çoğaltma, mevcut öğelere uyumlu akıllı dizi elemanı ekleme, JSONPath kopyalama, tümünü aç/kapat ve tek geçişli arama.
- **Çoklu Format Desteği**: **JSON**, **JSONC** (yorum satırları ve sonda virgül destekli), **YAML** ve **TOML** dosyalarını açın, düzenleyin, biçimlendirin ve canlı olarak birbirine dönüştürün.
- **Çift Yönlü Canlı Senkronizasyon**: Yeniden boyutlandırılabilir bölünmüş ekran (Form veya Node Canvas + **CodeMirror 6**) ile tam ekran Görsel, Kod ve Diff düzenleri.
- **Birleşik Geri Al / Yinele (Unified Undo / Redo)**: Form, Node Canvas ve Kod editörü arasında kesintisiz paylaşılan tek geçmiş yığını.
- **Hassasiyet Korumalı Sayılar**: `lossless-json` sayesinde büyük 64-bit tam sayılar ve yüksek hassasiyetli ondalık sayılar IEEE-754 kaybı olmadan korunur; istenirse metin tabanlı tam hassasiyet düzenlemesi açılabilir.
- **JSON Schema Doğrulaması**: Hazır şablonlar (`App Server Config`, `package.json`, `tsconfig.json`) ve özel JSON Schema yükleme/yapıştırma desteği; `enum` açılır listeleri, alan açıklamaları ve canlı doğrulama.
- **Satır ve Yapısal Diff**: Orijinal dosyaya göre satır numaralı karşılaştırma, string değerleri bozmadan biçimlendirme normalizasyonu, anahtar sıralama ve Eklenen/Silinen/Değişen JSONPath özeti.
- **Yerel Üretkenlik Araçları**: Sürükle-bırak dosya yükleme, otomatik `localStorage` taslak kurtarma, paylaşılabilir yerel `#data=` URL'leri, panoya kopyalama ve Açık / Koyu / Sistem temaları.

---

## Klavye Kısayolları

| Kısayol | İşlem |
| :--- | :--- |
| `Ctrl / Cmd + Z` | Geri al (Undo) |
| `Ctrl / Cmd + Shift + Z` veya `Ctrl / Cmd + Y` | Yinele (Redo) |
| `Ctrl / Cmd + S` | Mevcut yapılandırma dosyasını indir |
| `Ctrl / Cmd + Shift + F` | Belgeyi biçimlendir (Format) |
| `Enter` / `Esc` | Satır içi anahtar adı veya yeni alan girişini onayla / iptal et |

---

## Teknoloji Yığını

| Kategori | Teknolojiler |
| :--- | :--- |
| **Arayüz ve Stil** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Derleme Aracı** | Vite 8 |
| **Kod Editörü** | CodeMirror 6 (`@uiw/react-codemirror`, `@codemirror/lang-json`, `@codemirror/lint`) |
| **Düğüm Grafiği** | React Flow (`@xyflow/react`) + Dagre (`@dagrejs/dagre`) — lazy-loaded |
| **Formatlar ve Diff** | `lossless-json`, `jsonc-parser`, `js-yaml`, `smol-toml`, `diff` |
| **Kalite ve Test** | Vitest, React Testing Library, Oxlint |

---

## Geliştirme

### Kurulum

```bash
npm install
```

### Geliştirme Sunucusunu Başlatma

```bash
npm run dev
```

### Kalite Kontrolleri

```bash
npm run lint
npm run typecheck
npm test
```

### Üretim Derlemesi (Build)

```bash
npm run build
```

---

## Dağıtım (Deployment)

ConfigCanvas, `dist/` klasörüne tamamen statik bir paket olarak derlenir ve `main` dalında lint, typecheck ve test adımları geçtiğinde [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) iş akışı üzerinden otomatik olarak GitHub Pages'e yayınlanır.

Canlı Adres: **https://nsrht.github.io/config-canvas/**

---

## Lisans

MIT
