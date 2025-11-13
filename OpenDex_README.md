# 🧭 OpenDex: Modern Pokedex Interface

## ✍️ Application Description

**OpenDex** is a high-performance, responsive, client-side application designed to be a fast, accessible, and comprehensive reference tool for browsing and analyzing data from the **PokéAPI**. It leverages modern web standards to provide reliable access to creature data, even in offline environments.

---

## ✨ Key Features & PWA Capabilities

* **PWA Enabled:** The application can be installed on desktop and mobile devices, providing a seamless, near-native user experience.
* **Offline Data Access:** Utilizes **Service Workers** for static asset caching and **LocalStorage** for time-based caching of API data, ensuring reliable profile lookups when the network is unavailable.
* **AI-Powered Insights:** Integration with the Gemini API allows users to generate **competitive strategies** and unique **creative lore** for any creature (API Key required for this feature).
* **Real-time Analysis:** Dynamic display of creature stats, abilities, evolution chains, and a robust type-checker for quick advantage analysis.
* **Technical Stack:** Built using **Vanilla JavaScript**, **Tailwind CSS**, and standard web APIs, prioritizing performance and a lightweight footprint.

---

## 💡 Usage and Running the Application

### **Development Mode**
Start the local development server with hot module replacement:

```bash
npm run dev
```

The application will be available at:
👉 http://localhost:3000

### **Production Build**
Compile optimized static assets for deployment:

```bash
npm run build
```

The output will be located in the `/dist` directory — ready for any static hosting provider.

---

## 🤝 Contribution Guidelines

We welcome contributions! As an experienced Technical Lead, please ensure all Pull Requests meet the following criteria:

* **Code Consistency:** Run `npm run lint` and `npm run format` to ensure compliance.
* **Testing:** All new features must include relevant unit or integration tests.
* **Branching:** Use descriptive branch names (e.g., `feature/offline-caching`, `fix/mobile-bug`).
* **Documentation:** Update the relevant file documentation (`main.js`, `sw.js`) if necessary.

---

## ⚠️ Known Issues

* **Performance:** Sorting and filtering the complete dataset (Gen 1–9) simultaneously can cause minor UI blocking on low-power devices.
* **Accessibility:** Tab order and keyboard navigation on detail pages need a final audit. Target compliance: WCAG AA.
* **Cross-Origin Image Policy:** Some third-party sprite/artwork URLs may occasionally fail to load due to inconsistent CORS policies on the source host.

---

## ⚖️ Legal Disclaimer

**OpenDex | Copyright © 2024 sirreavidev.**

### Disclaimer of Affiliation

This "OpenDex" application is an unofficial, fan-made open-source analysis tool. It uses public data sources (like PokeAPI) to provide stats, type checking, and AI-generated competitive suggestions and lore.

We are not affiliated, endorsed, or officially connected with Nintendo, GAME FREAK inc., Creatures Inc., or any entity associated with the original trademarked content. All trademarks and registered trademarks are the property of their respective owners. This application is strictly for informational and entertainment purposes.
