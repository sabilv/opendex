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

# Running OpenDex on Docker

This guide explains how to build and run the **OpenDex** project (a static web app using Tailwind CSS and simple HTML/JS) using Docker.

---

## 🧩 Project Structure

Your project should look like this:

```
OpenDex/
├── public/
│   ├── css/
│   ├── js/
│   ├── index.html
│   ├── manifest.json
│   └── sw.js
├── dockerfile
├── package.json
├── tailwind.config.js
└── ...
```

---

## 🐳 Dockerfile Example

```dockerfile
# Stage 1: Use a lightweight Nginx image as the base server
FROM nginx:alpine

# Copy the contents of the public folder (HTML, JS, CSS, manifest, service worker)
COPY public/ /usr/share/nginx/html/

# Expose Nginx port
EXPOSE 80

# Run Nginx in foreground mode
CMD ["nginx", "-g", "daemon off;"]
```

---

## ⚙️ Build the Docker Image

Run this command from the project root (where the `dockerfile` is located):

```bash
docker build -t opendex-app .
```

---

## 🚀 Run the Container

Run the image on port 8081 (or any free port on your host):

```bash
docker run -d -p 8081:80 --name opendex opendex-app
```

Then visit:

👉 [http://localhost:8081](http://localhost:8081)

---

## 🧰 Useful Commands

Check running containers:
```bash
docker ps
```

Stop the container:
```bash
docker stop opendex
```

Remove the container:
```bash
docker rm opendex
```

Rebuild the image (after changes):
```bash
docker build -t opendex-app .
```

---

✅ **That’s it!**
You now have your OpenDex static site running on Docker with Nginx.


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
