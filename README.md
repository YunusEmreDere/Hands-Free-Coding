# VoiceCode AI - React Dashboard

Modern, glassmorphism tasarımlı AI chat arayüzü. Streamlit'ten React'a geçirilmiş versiyon.

## 🚀 Teknolojiler

- **React 18** + **TypeScript**
- **Vite** (super fast build tool)
- **Tailwind CSS** (utility-first styling)
- **Zustand** (lightweight state management)
- **Lucide React** (Modern, minimalist erişilebilirlik iconları)
- **React Markdown** (Yapay zeka çıktılarının zengin metin olarak render edilmesi)

## 📦 Kurulum

Projenin çalışabilmesi için yerel sistemde Node.js (v18+) ve arka planda veri akışını sağlayan VoiceCode FastAPI Backend sunucusunun aktif olması gerekmektedir.

```bash
# Dependencies'i yükle
npm install

# Development server'ı başlat (http://localhost:3000)
npm run dev

# Production build
npm run build

# Production preview
npm run preview
```

## 📁 Proje Yapısı

```
src/
├── components/
│   ├── Sidebar.tsx          # Sol menü (chat geçmişi, yeni chat, çıkış)
│   ├── Header.tsx           # Üst header (logo, navigation)
│   ├── Visualizer.tsx       # Ses visualizer (sol kolon)
│   ├── ChatInterface.tsx    # Chat arayüzü (sağ kolon)
│   └── Footer.tsx           # Alt footer (sistem bilgileri)
├── store/
│   └── chatStore.ts         # Zustand store (global state)
├── types/
│   └── index.ts             # TypeScript type definitions
├── styles/
│   └── globals.css          # Global styles + Tailwind
├── App.tsx                  # Ana uygulama
└── main.tsx                 # Entry point
```

## ✨ Özellikler

- **Otonom Ajan (ReAct) Canlı Akışı:** Arka planda koşan Qwen3:8b modelinin araç çağrılarını ve düşünce süreçlerini ekranda anlık olarak gösteren WebSocket entegrasyonu.
- **Dinamik Çift Tema Desteği:** WCAG 2.1 standartlarına uygun, aydınlık ve karanlık mod geçişlerinde metin kontrastını otomatik optimize eden tasarım.
- **Yerel Ses İşleme Entegrasyonu:** Mikrofondan alınan veriyi asenkron olarak FastAPI sunucusuna ileten ve transkripsiyon süreçlerini canlı olarak besleyen ses kayıt katmanı.
- **Gelişmiş Markdown ve Kod Blokları:** Yapay zekanın ürettiği kodları sözdizmi vurgulaması ile temiz bir şekilde gösteren arayüz.

## 🎨 Renk Paleti

- **Background**: `#0a0a12`
- **Panel**: `#0f0f1a`
- **Border**: `#1a1a2e`
- **Purple**: `#7c3aed`
- **Cyan**: `#06b6d4`

## 🔧 Geliştirme

```bash
# Lint check
npm run lint

# Type check
npx tsc --noEmit
```

## 📝 Notlar

- Chat mesajları browser session'ında saklanır (localStorage yok, refresh'te silinir)
- AI yanıtları şu an simüle edilmiş (gerçek API entegrasyonu için `ChatInterface.tsx` güncellenebilir)
- Tailwind CSS kullanıldı, custom CSS minimal
---

